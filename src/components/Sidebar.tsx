import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { useChatStore } from '../store/useChatStore';
import { logoutUser } from '../firebase/auth';
import { collection, query, where, onSnapshot, or, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { Chat, User, Friend, FriendRequest } from '../types';
import { LogOut, Moon, Sun, Search, UserPlus, Users, MessageSquare, X, Settings } from 'lucide-react';
import FriendSearch from './FriendSearch';
import FriendRequests from './FriendRequests';
import ChatList from './ChatList';
import FriendList from './FriendList';
import ProfileModal from './ProfileModal';

export default function Sidebar({ onClose }: { onClose: () => void }) {
  const { user } = useAuthStore();
  const { isDarkMode, toggleTheme } = useThemeStore();
  const [activeTab, setActiveTab] = useState<'chats' | 'friends' | 'add'>('chats');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const handleLogout = async () => {
    const { updateStatus } = useAuthStore.getState();
    try {
      await updateStatus('offline');
    } catch (error) {
      console.error('Error updating status on logout:', error);
    }
    await logoutUser();
  };

  return (
    <div className="flex flex-col h-full w-full bg-gray-50 dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800">
      {/* Header / Profile */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between bg-white dark:bg-gray-800/50">
        <div className="flex items-center space-x-3 group cursor-pointer" onClick={() => setIsProfileModalOpen(true)}>
          <div className="relative">
            <img src={user?.avatar} alt={user?.username} className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 object-cover ring-2 ring-transparent group-hover:ring-indigo-500 transition-all" />
            <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-gray-800 ${user?.status === 'online' ? 'bg-green-500' : 'bg-gray-500'}`}></div>
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-gray-900 dark:text-white leading-tight truncate group-hover:text-indigo-500 transition-colors">{user?.username}</h3>
            <p className="text-[10px] text-gray-500 dark:text-gray-400 font-mono">#{user?.tag}</p>
          </div>
        </div>
        <div className="flex items-center space-x-1">
          <button onClick={() => setIsProfileModalOpen(true)} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors" title="Settings">
            <Settings className="w-5 h-5" />
          </button>
          <button onClick={toggleTheme} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors">
            {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={handleLogout} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors" title="Logout">
            <LogOut className="w-5 h-5" />
          </button>
          <button onClick={onClose} className="md:hidden p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <ProfileModal isOpen={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} />

      {/* Tabs */}
      <div className="flex p-2 space-x-1 bg-gray-100 dark:bg-gray-800/50 m-4 rounded-xl">
        <button
          onClick={() => setActiveTab('chats')}
          className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${activeTab === 'chats' ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Chats</span>
        </button>
        <button
          onClick={() => setActiveTab('friends')}
          className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${activeTab === 'friends' ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
        >
          <Users className="w-4 h-4" />
          <span>Friends</span>
        </button>
        <button
          onClick={() => setActiveTab('add')}
          className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${activeTab === 'add' ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
        >
          <UserPlus className="w-4 h-4" />
          <span>Add</span>
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {activeTab === 'chats' && <ChatList />}
        {activeTab === 'friends' && <FriendList />}
        {activeTab === 'add' && (
          <div className="space-y-6">
            <FriendSearch />
            <FriendRequests />
          </div>
        )}
      </div>
    </div>
  );
}
