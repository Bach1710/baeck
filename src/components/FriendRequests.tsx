import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc, updateDoc, addDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuthStore } from '../store/useAuthStore';
import { FriendRequest, User } from '../types';
import { Check, X } from 'lucide-react';
import toast from 'react-hot-toast';

export default function FriendRequests() {
  const { user } = useAuthStore();
  const [requests, setRequests] = useState<{ request: FriendRequest; fromUser: User }[]>([]);

  useEffect(() => {
    if (!user || !user.uid) return;

    const q = query(
      collection(db, 'friendRequests'),
      where('toUserId', '==', user.uid),
      where('status', '==', 'pending')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const requestsData: { request: FriendRequest; fromUser: User }[] = [];
      
      for (const docSnapshot of snapshot.docs) {
        const request = { id: docSnapshot.id, ...docSnapshot.data() } as FriendRequest;
        
        // Fetch user details
        const userDoc = await getDoc(doc(db, 'users', request.fromUserId));
        if (userDoc.exists()) {
          requestsData.push({
            request,
            fromUser: userDoc.data() as User,
          });
        }
      }
      
      setRequests(requestsData);
    });

    return () => unsubscribe();
  }, [user]);

  const handleRequest = async (requestId: string, fromUserId: string, accept: boolean) => {
    if (!user || !user.uid) return;
    try {
      const requestRef = doc(db, 'friendRequests', requestId);
      
      if (accept) {
        await updateDoc(requestRef, { status: 'accepted' });
        
        // Add to friends collection with a consistent ID
        const friendId = [user.uid, fromUserId].sort().join('_');
        await setDoc(doc(db, 'friends', friendId), {
          id: friendId,
          user1: user.uid,
          user2: fromUserId,
          createdAt: Date.now(),
        });

        // Create a chat automatically with a consistent ID
        const chatId = [user.uid, fromUserId].sort().join('_');
        const chatRef = doc(db, 'chats', chatId);
        const chatDoc = await getDoc(chatRef);
        
        if (!chatDoc.exists()) {
          await setDoc(chatRef, {
            id: chatId,
            participants: [user.uid, fromUserId],
            updatedAt: Date.now(),
            isGroup: false,
            themeColor: 'bg-indigo-600',
            unreadCount: {
              [user.uid]: 0,
              [fromUserId]: 0
            }
          });
        }

        toast.success('Friend request accepted!');
      } else {
        await updateDoc(requestRef, { status: 'rejected' });
        toast.success('Friend request rejected');
      }
    } catch (error) {
      console.error('Error handling friend request:', error);
      toast.error('Failed to process request');
    }
  };

  if (requests.length === 0) return null;

  return (
    <div className="px-2 mt-6">
      <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3 px-2">
        Pending Requests ({requests.length})
      </h3>
      <div className="space-y-2">
        {requests.map(({ request, fromUser }) => (
          <div key={request.id} className="flex items-center justify-between p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="flex items-center space-x-3">
              <img src={fromUser.avatar} alt={fromUser.username} className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700" />
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{fromUser.username}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">wants to be friends</p>
              </div>
            </div>
            <div className="flex items-center space-x-1">
              <button
                onClick={() => handleRequest(request.id, fromUser.uid, true)}
                className="p-2 rounded-lg bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/50 transition-colors"
              >
                <Check className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleRequest(request.id, fromUser.uid, false)}
                className="p-2 rounded-lg bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
