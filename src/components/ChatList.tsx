import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc, getDocs, orderBy, addDoc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuthStore } from '../store/useAuthStore';
import { useChatStore } from '../store/useChatStore';
import { Chat, User } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { Users, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import UserModal from './UserModal';

export default function ChatList() {
  const { user } = useAuthStore();
  const { activeChat, setActiveChat } = useChatStore();
  const [chats, setChats] = useState<{ chat: Chat; otherUser?: User }[]>([]);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [friends, setFriends] = useState<User[]>([]);
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [globalChat, setGlobalChat] = useState<Chat | null>(null);

  const GLOBAL_CHAT_ID = 'global_chat_room';

  useEffect(() => {
    if (!user || !user.uid) return;

    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid)
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const chatsData: { chat: Chat; otherUser?: User }[] = [];

      for (const docSnapshot of snapshot.docs) {
        const chat = { id: docSnapshot.id, ...docSnapshot.data() } as Chat;
        
        if (!chat.isGroup) {
          const otherUserId = chat.participants.find((id) => id !== user.uid);
          if (otherUserId) {
            const userDoc = await getDoc(doc(db, 'users', otherUserId));
            if (userDoc.exists()) {
              chatsData.push({ chat, otherUser: userDoc.data() as User });
            }
          }
        } else {
          chatsData.push({ chat });
        }
      }

      // Sort chats client-side to avoid requiring a composite index
      chatsData.sort((a, b) => b.chat.updatedAt - a.chat.updatedAt);

      setChats(chatsData);

      // Sync active chat if it was updated
      const currentActiveChatId = useChatStore.getState().activeChat?.id;
      if (currentActiveChatId) {
        const updatedActiveChat = chatsData.find(c => c.chat.id === currentActiveChatId);
        if (updatedActiveChat) {
          useChatStore.getState().setActiveChat(updatedActiveChat.chat, updatedActiveChat.otherUser);
        }
      }
    });

    // Fetch friends for group creation
    const fetchFriends = async () => {
      const q1 = query(collection(db, 'friends'), where('user1', '==', user.uid));
      const q2 = query(collection(db, 'friends'), where('user2', '==', user.uid));
      
      const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      const friendsData: User[] = [];
      
      const processDocs = async (docs: any[], otherField: string) => {
        for (const docSnapshot of docs) {
          const data = docSnapshot.data();
          const otherUserId = data[otherField];
          const userDoc = await getDoc(doc(db, 'users', otherUserId));
          if (userDoc.exists()) {
            friendsData.push(userDoc.data() as User);
          }
        }
      };
      
      await processDocs(snap1.docs, 'user2');
      await processDocs(snap2.docs, 'user1');
      
      const unique = Array.from(new Map(friendsData.map((item) => [item.uid, item])).values());
      setFriends(unique);
    };

    fetchFriends();

    // Setup Global Chat
    const setupGlobalChat = async () => {
      const globalDoc = await getDoc(doc(db, 'chats', GLOBAL_CHAT_ID));
      if (!globalDoc.exists()) {
        const globalData: any = {
          id: GLOBAL_CHAT_ID,
          participants: [], // Everyone is a participant implicitly or explicitly
          isGroup: true,
          groupName: 'Global Community',
          groupAvatar: 'https://api.dicebear.com/7.x/shapes/svg?seed=global',
          updatedAt: Date.now(),
          themeColor: 'bg-indigo-600',
          isGlobal: true
        };
        await setDoc(doc(db, 'chats', GLOBAL_CHAT_ID), globalData);
      }
      
      return onSnapshot(doc(db, 'chats', GLOBAL_CHAT_ID), (docSnap) => {
        if (docSnap.exists()) {
          const globalData = { id: docSnap.id, ...docSnap.data() } as Chat;
          setGlobalChat(globalData);
          
          if (useChatStore.getState().activeChat?.id === GLOBAL_CHAT_ID) {
            useChatStore.getState().setActiveChat(globalData, null);
          }
        }
      });
    };
    
    let unsubscribeGlobal: () => void;
    setupGlobalChat().then(unsub => {
      if (unsub) unsubscribeGlobal = unsub;
    });

    return () => {
      unsubscribe();
      if (unsubscribeGlobal) unsubscribeGlobal();
    };
  }, [user]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedFriends.length === 0 || !user) {
      toast.error('Please enter a group name and select at least one friend');
      return;
    }

    try {
      const participants = [user.uid, ...selectedFriends];
      const newChatRef = await addDoc(collection(db, 'chats'), {
        participants,
        updatedAt: Date.now(),
        isGroup: true,
        groupName: groupName.trim(),
        groupAvatar: `https://api.dicebear.com/7.x/initials/svg?seed=${groupName.trim()}`,
        adminId: user.uid,
      });

      // Update the document with its ID
      await updateDoc(doc(db, 'chats', newChatRef.id), { id: newChatRef.id });

      toast.success('Group created successfully!');
      setShowCreateGroup(false);
      setGroupName('');
      setSelectedFriends([]);
    } catch (error) {
      console.error('Error creating group:', error);
      toast.error('Failed to create group');
    }
  };

  const toggleFriendSelection = (friendId: string) => {
    setSelectedFriends((prev) => 
      prev.includes(friendId) 
        ? prev.filter((id) => id !== friendId)
        : [...prev, friendId]
    );
  };

  return (
    <div className="space-y-1 relative h-full flex flex-col">
      <div className="px-2 pb-2 flex justify-between items-center sticky top-0 bg-gray-50 dark:bg-gray-900 z-10">
        <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
          Recent Chats
        </h3>
        <button 
          onClick={() => setShowCreateGroup(true)}
          className="p-1 text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-md transition-colors"
          title="Create Group"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {showCreateGroup && (
        <div className="absolute inset-0 z-20 bg-white dark:bg-gray-800 p-4 flex flex-col h-full overflow-hidden">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Create Group</h3>
            <button onClick={() => setShowCreateGroup(false)} className="p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full">
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <form onSubmit={handleCreateGroup} className="flex flex-col h-full">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Group Name</label>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Awesome Group"
                required
              />
            </div>
            
            <div className="mb-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Select Members</label>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-2 mb-4 pr-2">
              {friends.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">No friends available to add.</p>
              ) : (
                friends.map((friend) => (
                  <div 
                    key={friend.uid} 
                    onClick={() => toggleFriendSelection(friend.uid)}
                    className={`flex items-center p-2 rounded-lg cursor-pointer transition-colors border ${
                      selectedFriends.includes(friend.uid) 
                        ? 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-200 dark:border-indigo-800' 
                        : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    <img src={friend.avatar} alt={friend.username} className="w-8 h-8 rounded-full mr-3" />
                    <span className="text-sm font-medium text-gray-900 dark:text-white flex-1">{friend.username}</span>
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      selectedFriends.includes(friend.uid) ? 'bg-indigo-500 border-indigo-500' : 'border-gray-300 dark:border-gray-600'
                    }`}>
                      {selectedFriends.includes(friend.uid) && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <button
              type="submit"
              disabled={!groupName.trim() || selectedFriends.length === 0}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Create Group
            </button>
          </form>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {/* Global Chat Item */}
        {globalChat && (
          <div
            onClick={() => setActiveChat(globalChat)}
            className={`flex items-center p-3 rounded-xl cursor-pointer transition-colors relative mb-1 ${
              activeChat?.id === GLOBAL_CHAT_ID
                ? 'bg-indigo-50 dark:bg-indigo-900/40 border-l-4 border-indigo-500 shadow-sm'
                : 'hover:bg-gray-100 dark:hover:bg-gray-800/60 border-l-4 border-transparent'
            }`}
          >
            <div className="relative flex-shrink-0 mr-3">
              <div className="w-12 h-12 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center ring-2 ring-indigo-500/20">
                <Users className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-gray-900 bg-green-500"></div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-baseline mb-0.5">
                <h4 className={`text-sm font-bold truncate ${activeChat?.id === GLOBAL_CHAT_ID ? 'text-indigo-900 dark:text-indigo-100' : 'text-gray-900 dark:text-white'}`}>
                  Global Community
                </h4>
                <span className="text-[10px] bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-bold uppercase tracking-tighter">Public</span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                Chat with everyone in the community!
              </p>
            </div>
          </div>
        )}

        <div className="h-px bg-gray-200 dark:bg-gray-800 my-2 mx-4 opacity-50"></div>

        {chats.length === 0 && !globalChat ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400 p-4 text-center mt-10">
            <Users className="w-12 h-12 mb-4 text-gray-300 dark:text-gray-600" />
            <p>No chats yet</p>
            <p className="text-sm mt-2">Add friends to start chatting!</p>
          </div>
        ) : (
          chats.map(({ chat, otherUser }) => {
            const isActive = activeChat?.id === chat.id;
            const displayName = chat.isGroup ? chat.groupName : otherUser?.username;
            const displayAvatar = chat.isGroup ? chat.groupAvatar || `https://api.dicebear.com/7.x/initials/svg?seed=${chat.groupName}` : otherUser?.avatar;
            const unreadCount = chat.unreadCount?.[user?.uid || ''] || 0;
            
            return (
              <div
                key={chat.id}
                onClick={() => setActiveChat(chat, otherUser)}
                className={`flex items-center p-3 rounded-xl cursor-pointer transition-colors relative ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-900/40 border-l-4 border-indigo-500'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800/60 border-l-4 border-transparent'
                }`}
              >
                <div 
                  className="relative flex-shrink-0 mr-3 cursor-pointer group/avatar"
                  onClick={(e) => {
                    if (!chat.isGroup && otherUser) {
                      e.stopPropagation();
                      setSelectedUser(otherUser);
                    }
                  }}
                >
                  <img src={displayAvatar} alt={displayName} className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 object-cover ring-2 ring-transparent group-hover/avatar:ring-indigo-500 transition-all" />
                  {!chat.isGroup && otherUser && (
                    <div className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-gray-900 ${otherUser.status === 'online' ? 'bg-green-500' : 'bg-gray-500'}`}></div>
                  )}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline mb-0.5">
                    <div className="min-w-0">
                      <h4 className={`text-sm font-semibold truncate ${isActive ? 'text-indigo-900 dark:text-indigo-100' : 'text-gray-900 dark:text-white'}`}>
                        {displayName}
                      </h4>
                      {!chat.isGroup && otherUser && (
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 font-mono truncate">#{otherUser.tag}</p>
                      )}
                    </div>
                    <div className="flex flex-col items-end flex-shrink-0 ml-2">
                      {chat.lastMessage && (
                        <span className="text-[10px] text-gray-500 dark:text-gray-400">
                          {formatDistanceToNow(chat.lastMessage.createdAt, { addSuffix: true })}
                        </span>
                      )}
                      {unreadCount > 0 && (
                        <div className="mt-1 bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] flex items-center justify-center shadow-sm">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {chat.lastMessage && (
                    <p className={`text-sm truncate ${isActive ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-500 dark:text-gray-400'}`}>
                      {chat.lastMessage.senderId === user?.uid ? 'You: ' : ''}
                      {chat.lastMessage.text || 'Sent an attachment'}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <UserModal 
        user={selectedUser} 
        isOpen={!!selectedUser} 
        onClose={() => setSelectedUser(null)} 
      />
    </div>
  );
}
