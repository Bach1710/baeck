import { User } from '../types';
import { X, MessageCircle, UserPlus, Check, Clock, Shield } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { useAuthStore } from '../store/useAuthStore';
import { useChatStore } from '../store/useChatStore';
import { db } from '../firebase/config';
import { doc, getDoc, setDoc, query, collection, where, getDocs, addDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useState, useEffect } from 'react';

interface UserModalProps {
  user: User | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function UserModal({ user: targetUser, isOpen, onClose }: UserModalProps) {
  const { user: currentUser } = useAuthStore();
  const { setActiveChat } = useChatStore();
  const [isFriend, setIsFriend] = useState(false);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);

  useEffect(() => {
    if (!currentUser || !targetUser || !isOpen) return;

    const checkFriendship = async () => {
      // Check if already friends
      const chatId = [currentUser.uid, targetUser.uid].sort().join('_');
      const friendRef = doc(db, 'friends', chatId);
      const friendDoc = await getDoc(friendRef);
      setIsFriend(friendDoc.exists());

      // Check for pending requests
      const q1 = query(
        collection(db, 'friendRequests'),
        where('fromUserId', '==', currentUser.uid),
        where('toUserId', '==', targetUser.uid),
        where('status', '==', 'pending')
      );
      const q2 = query(
        collection(db, 'friendRequests'),
        where('fromUserId', '==', targetUser.uid),
        where('toUserId', '==', currentUser.uid),
        where('status', '==', 'pending')
      );
      
      const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      setHasPendingRequest(!snap1.empty || !snap2.empty);
    };

    checkFriendship();
  }, [currentUser, targetUser, isOpen]);

  const startChat = async () => {
    if (!currentUser || !targetUser) return;
    const chatId = [currentUser.uid, targetUser.uid].sort().join('_');
    
    const chatRef = doc(db, 'chats', chatId);
    const chatDoc = await getDoc(chatRef);
    
    if (!chatDoc.exists()) {
      await setDoc(chatRef, {
        id: chatId,
        participants: [currentUser.uid, targetUser.uid],
        updatedAt: Date.now(),
        isGroup: false,
      });
    }
    
    const newChatDoc = await getDoc(chatRef);
    setActiveChat({ id: newChatDoc.id, ...newChatDoc.data() } as any, targetUser);
    onClose();
  };

  const sendFriendRequest = async () => {
    if (!currentUser || !targetUser) return;
    try {
      await addDoc(collection(db, 'friendRequests'), {
        fromUserId: currentUser.uid,
        toUserId: targetUser.uid,
        status: 'pending',
        createdAt: Date.now(),
      });
      setHasPendingRequest(true);
      toast.success('Friend request sent!');
    } catch (error) {
      toast.error('Failed to send request');
    }
  };

  if (!targetUser) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="bg-white dark:bg-gray-900 w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden border border-gray-200 dark:border-gray-800"
          >
            {/* Cover / Header */}
            <div className="h-24 bg-gradient-to-r from-indigo-500 to-purple-600 relative">
              <button 
                onClick={onClose}
                className="absolute top-4 right-4 p-2 bg-black/20 hover:bg-black/40 text-white rounded-full transition-colors backdrop-blur-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Profile Info */}
            <div className="px-6 pb-6 relative">
              <div className="flex justify-between items-end -mt-12 mb-4">
                <div className="relative">
                  <img 
                    src={targetUser.avatar} 
                    alt={targetUser.username} 
                    className="w-24 h-24 rounded-2xl border-4 border-white dark:border-gray-900 bg-gray-200 dark:bg-gray-800 object-cover shadow-xl"
                  />
                  <div className={`absolute bottom-1 right-1 w-5 h-5 rounded-full border-4 border-white dark:border-gray-900 ${targetUser.status === 'online' ? 'bg-green-500' : 'bg-gray-500'}`}></div>
                </div>
                
                <div className="flex space-x-2 pb-1">
                  {currentUser?.uid !== targetUser.uid && (
                    <>
                      {!isFriend && !hasPendingRequest && (
                        <button 
                          onClick={sendFriendRequest}
                          className="p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-lg shadow-indigo-500/20 transition-all transform hover:scale-105"
                          title="Add Friend"
                        >
                          <UserPlus className="w-5 h-5" />
                        </button>
                      )}
                      {hasPendingRequest && !isFriend && (
                        <div className="p-3 bg-gray-100 dark:bg-gray-800 text-gray-500 rounded-xl" title="Request Pending">
                          <Clock className="w-5 h-5" />
                        </div>
                      )}
                      <button 
                        onClick={startChat}
                        className="p-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-all transform hover:scale-105"
                        title="Message"
                      >
                        <MessageCircle className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-0.5">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
                  {targetUser.username}
                  {targetUser.uid === currentUser?.uid && (
                    <span className="ml-2 text-[10px] bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">You</span>
                  )}
                </h2>
                <p className="text-lg font-mono font-medium text-indigo-600 dark:text-indigo-400">
                  #{targetUser.tag}
                </p>
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                  <Clock className="w-4 h-4 mr-3 text-gray-400" />
                  <span>
                    {targetUser.status === 'online' 
                      ? 'Currently Online' 
                      : `Last seen ${formatDistanceToNow(targetUser.lastSeen, { addSuffix: true })}`}
                  </span>
                </div>
                <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                  <Shield className="w-4 h-4 mr-3 text-gray-400" />
                  <span>Member since {new Date(targetUser.createdAt).toLocaleDateString()}</span>
                </div>
              </div>

              {isFriend && (
                <div className="mt-6 p-3 bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-900/30 rounded-xl flex items-center text-green-700 dark:text-green-400 text-sm">
                  <Check className="w-4 h-4 mr-2" />
                  You are friends with {targetUser.username}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
