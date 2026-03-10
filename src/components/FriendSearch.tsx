import React, { useState } from 'react';
import { collection, query, where, getDocs, addDoc, getDoc, doc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuthStore } from '../store/useAuthStore';
import { User } from '../types';
import { Search, UserPlus, Check } from 'lucide-react';
import toast from 'react-hot-toast';

export default function FriendSearch() {
  const { user } = useAuthStore();
  const [username, setUsername] = useState('');
  const [tag, setTag] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !tag.trim() || !user || !user.uid) return;

    setIsSearching(true);
    try {
      const q = query(
        collection(db, 'users'), 
        where('username', '==', username.trim()),
        where('tag', '==', tag.trim())
      );
      const querySnapshot = await getDocs(q);
      
      const results: User[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data() as User;
        if (data.uid !== user.uid) {
          results.push(data);
        }
      });
      
      setSearchResults(results);
      if (results.length === 0) {
        toast.error('User not found. Check username and tag.');
      }
    } catch (error) {
      console.error('Error searching users:', error);
      toast.error('Failed to search users');
    } finally {
      setIsSearching(false);
    }
  };

  const sendFriendRequest = async (toUserId: string) => {
    if (!user || !user.uid || !toUserId) return;
    try {
      // Check if already friends
      const friendId = [user.uid, toUserId].sort().join('_');
      const friendDoc = await getDoc(doc(db, 'friends', friendId));
      if (friendDoc.exists()) {
        toast.error('You are already friends with this user');
        return;
      }

      // Check if request already exists
      const q1 = query(
        collection(db, 'friendRequests'),
        where('fromUserId', '==', user.uid),
        where('toUserId', '==', toUserId)
      );
      const q2 = query(
        collection(db, 'friendRequests'),
        where('fromUserId', '==', toUserId),
        where('toUserId', '==', user.uid)
      );
      
      const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      
      if (!snap1.empty || !snap2.empty) {
        toast.error('Friend request already exists');
        return;
      }

      await addDoc(collection(db, 'friendRequests'), {
        fromUserId: user.uid,
        toUserId,
        status: 'pending',
        createdAt: Date.now(),
      });
      
      setSentRequests(new Set([...sentRequests, toUserId]));
      toast.success('Friend request sent!');
    } catch (error) {
      console.error('Error sending friend request:', error);
      toast.error('Failed to send request');
    }
  };

  return (
    <div className="px-2">
      <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3 px-2">
        Add Friend
      </h3>
      <form onSubmit={handleSearch} className="mb-4 space-y-2">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block pl-10 p-2.5 transition-colors"
            />
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <Search className="w-4 h-4 text-gray-500 dark:text-gray-400" />
            </div>
          </div>
          <div className="relative w-24">
            <span className="absolute inset-y-0 left-3 flex items-center text-gray-400 font-mono text-sm">#</span>
            <input
              type="text"
              value={tag}
              onChange={(e) => setTag(e.target.value.replace(/\D/g, '').slice(0, 3))}
              placeholder="123"
              className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block pl-6 p-2.5 transition-colors font-mono"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={isSearching || !username.trim() || !tag.trim()}
          className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold py-2.5 rounded-lg transition-all shadow-sm flex items-center justify-center gap-2"
        >
          {isSearching ? 'Searching...' : (
            <>
              <Search className="w-4 h-4" />
              Find User
            </>
          )}
        </button>
      </form>

      <div className="space-y-2">
        {searchResults.map((resultUser) => (
          <div key={resultUser.uid} className="flex items-center justify-between p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="flex items-center space-x-3">
              <img src={resultUser.avatar} alt={resultUser.username} className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700" />
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{resultUser.username}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">#{resultUser.tag}</p>
              </div>
            </div>
            <button
              onClick={() => sendFriendRequest(resultUser.uid)}
              disabled={sentRequests.has(resultUser.uid)}
              className={`p-2 rounded-lg transition-colors ${
                sentRequests.has(resultUser.uid)
                  ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 cursor-default'
                  : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
              }`}
            >
              {sentRequests.has(resultUser.uid) ? <Check className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
