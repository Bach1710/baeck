import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuthStore } from '../store/useAuthStore';
import { useChatStore } from '../store/useChatStore';
import { User } from '../types';
import { MessageCircle, Users } from 'lucide-react';
import UserModal from './UserModal';

export default function FriendList() {
  const { user } = useAuthStore();
  const { setActiveChat } = useChatStore();
  const [friends, setFriends] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  useEffect(() => {
    if (!user || !user.uid) return;

    // We need to query friends where user1 == uid OR user2 == uid
    // Firestore OR queries are supported now
    const q1 = query(collection(db, 'friends'), where('user1', '==', user.uid));
    const q2 = query(collection(db, 'friends'), where('user2', '==', user.uid));

    const unsubscribe1 = onSnapshot(q1, async (snapshot) => {
      fetchFriends(snapshot.docs, 'user2');
    });

    const unsubscribe2 = onSnapshot(q2, async (snapshot) => {
      fetchFriends(snapshot.docs, 'user1');
    });

    const fetchFriends = async (docs: any[], otherField: string) => {
      const friendsData: User[] = [];
      for (const docSnapshot of docs) {
        const data = docSnapshot.data();
        const otherUserId = data[otherField];
        const userDoc = await getDoc(doc(db, 'users', otherUserId));
        if (userDoc.exists()) {
          friendsData.push(userDoc.data() as User);
        }
      }
      
      setFriends((prev) => {
        // Merge and deduplicate
        const newFriends = [...prev, ...friendsData];
        const unique = Array.from(new Map(newFriends.map((item) => [item.uid, item])).values());
        return unique;
      });
    };

    return () => {
      unsubscribe1();
      unsubscribe2();
    };
  }, [user]);

  const startChat = async (friend: User) => {
    if (!user) return;
    const chatId = [user.uid, friend.uid].sort().join('_');
    
    const chatRef = doc(db, 'chats', chatId);
    const chatDoc = await getDoc(chatRef);
    
    if (!chatDoc.exists()) {
      await setDoc(chatRef, {
        id: chatId,
        participants: [user.uid, friend.uid],
        updatedAt: Date.now(),
        isGroup: false,
      });
    }
    
    // Set active chat
    const newChatDoc = await getDoc(chatRef);
    setActiveChat({ id: newChatDoc.id, ...newChatDoc.data() } as any, friend);
  };

  if (friends.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400 p-4 text-center">
        <Users className="w-12 h-12 mb-4 text-gray-300 dark:text-gray-600" />
        <p>No friends yet</p>
        <p className="text-sm mt-2">Go to Add tab to find friends!</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {friends.map((friend) => (
        <div key={friend.uid} className="flex items-center justify-between p-3 hover:bg-gray-100 dark:hover:bg-gray-800/60 rounded-xl transition-colors group">
          <div className="flex items-center space-x-3 cursor-pointer flex-1" onClick={() => setSelectedUser(friend)}>
            <div className="relative">
              <img src={friend.avatar} alt={friend.username} className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 object-cover" />
              <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-gray-900 ${friend.status === 'online' ? 'bg-green-500' : 'bg-gray-500'}`}></div>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white leading-tight">{friend.username}</p>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-mono">#{friend.tag}</p>
            </div>
          </div>
          <button
            onClick={() => startChat(friend)}
            className="p-2 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
          >
            <MessageCircle className="w-5 h-5" />
          </button>
        </div>
      ))}

      <UserModal 
        user={selectedUser} 
        isOpen={!!selectedUser} 
        onClose={() => setSelectedUser(null)} 
      />
    </div>
  );
}
