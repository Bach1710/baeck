import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut,
  signInWithPopup,
  GoogleAuthProvider
} from 'firebase/auth';
import { doc, setDoc, getDoc, getDocs, query, collection, where } from 'firebase/firestore';
import { auth, db } from './config';
import { User } from '../types';

const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = async () => {
  const result = await signInWithPopup(auth, googleProvider);
  const firebaseUser = result.user;

  // Check if user already exists in Firestore
  const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
  
  if (!userDoc.exists()) {
    // Create new user profile if it doesn't exist
    const username = firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User';
    const tag = await generateUniqueTag(username);
    const fullTag = `${username}#${tag}`;

    const newUser: User = {
      uid: firebaseUser.uid,
      username,
      tag,
      fullTag,
      avatar: firebaseUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${fullTag}`,
      email: firebaseUser.email || '',
      status: 'online',
      lastSeen: Date.now(),
      createdAt: Date.now(),
    };

    await setDoc(doc(db, 'users', firebaseUser.uid), newUser);
    return newUser;
  }

  return userDoc.data() as User;
};

export const generateUniqueTag = async (username: string): Promise<string> => {
  let tag = '';
  let isUnique = false;
  while (!isUnique) {
    tag = Math.floor(100 + Math.random() * 900).toString();
    const fullTag = `${username}#${tag}`;
    const q = query(collection(db, 'users'), where('fullTag', '==', fullTag));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      isUnique = true;
    }
  }
  return tag;
};

export const registerUser = async (email: string, password: string, username: string) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const firebaseUser = userCredential.user;

  const tag = await generateUniqueTag(username);
  const fullTag = `${username}#${tag}`;

  const newUser: User = {
    uid: firebaseUser.uid,
    username,
    tag,
    fullTag,
    avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${fullTag}`,
    email,
    status: 'online',
    lastSeen: Date.now(),
    createdAt: Date.now(),
  };

  await setDoc(doc(db, 'users', firebaseUser.uid), newUser);
  return newUser;
};

export const loginUser = async (email: string, password: string) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
};

export const logoutUser = async () => {
  await signOut(auth);
};
