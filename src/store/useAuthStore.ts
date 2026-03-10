import { create } from 'zustand';
import { User } from '../types';
import { auth, db } from '../firebase/config';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';

interface AuthState {
  user: User | null;
  pendingUser: any | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setPendingUser: (user: any | null) => void;
  initialize: () => void;
  updateStatus: (status: 'online' | 'offline') => Promise<void>;
  verifyOtp: () => Promise<void>;
  updateProfile: (data: { username?: string; avatar?: string; tag?: string }) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  pendingUser: null,
  isLoading: true,
  setUser: (user) => set({ user }),
  setPendingUser: (user) => set({ pendingUser: user }),
  initialize: () => {
    onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const isOtpVerified = localStorage.getItem('otpVerified') === 'true';
        
        if (isOtpVerified) {
          // Fetch user details from Firestore
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data() as User;
            set({ user: userData, pendingUser: null, isLoading: false });
            // Set online status
            get().updateStatus('online');
          } else {
            set({ user: null, pendingUser: null, isLoading: false });
          }
        } else {
          // User is authenticated but OTP not verified
          set({ user: null, pendingUser: firebaseUser, isLoading: false });
        }
      } else {
        set({ user: null, pendingUser: null, isLoading: false });
        
        // Clear active chat when logged out
        import('./useChatStore').then(({ useChatStore }) => {
          useChatStore.getState().setActiveChat(null, null);
        });
      }
    });
  },
  verifyOtp: async () => {
    const { pendingUser } = get();
    if (pendingUser) {
      localStorage.setItem('otpVerified', 'true');
      const userDoc = await getDoc(doc(db, 'users', pendingUser.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data() as User;
        set({ user: userData, pendingUser: null });
        get().updateStatus('online');
      }
    }
  },
  updateProfile: async (data) => {
    const { user } = get();
    if (!user || !user.uid) return;
    try {
      const updates: any = { ...data };
      const newUsername = data.username || user.username;
      const newTag = data.tag || user.tag;
      
      if (data.username || data.tag) {
        const fullTag = `${newUsername}#${newTag}`;
        
        // Check if the new fullTag is already taken by another user
        if (fullTag !== user.fullTag) {
          const { query, collection, where, getDocs } = await import('firebase/firestore');
          const q = query(collection(db, 'users'), where('fullTag', '==', fullTag));
          const querySnapshot = await getDocs(q);
          
          if (!querySnapshot.empty) {
            throw new Error('This Username and Tag combination is already taken.');
          }
        }
        
        updates.fullTag = fullTag;
      }
      
      await updateDoc(doc(db, 'users', user.uid), updates);
      set({ user: { ...user, ...updates } });
    } catch (error) {
      console.error('Error updating profile:', error);
      throw error;
    }
  },
  updateStatus: async (status) => {
    const { user } = get();
    if (!user || !user.uid) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        status,
        lastSeen: Date.now(),
      });
      set({ user: { ...user, status, lastSeen: Date.now() } });
    } catch (error) {
      console.error('Error updating status:', error);
    }
  },
}));
