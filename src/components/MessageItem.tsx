import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, deleteDoc, getDocs, where, doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { Message, Reaction, User } from '../types';
import { format } from 'date-fns';
import { File, Smile, Plus, X, Download, Maximize2, Trash2, Copy } from 'lucide-react';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';

interface MessageItemProps {
  message: Message;
  isMine: boolean;
  showAvatar: boolean;
  activeChatUser: User | null;
  themeColor?: string;
}

export default function MessageItem({ message, isMine, showAvatar, activeChatUser, themeColor }: MessageItemProps) {
  const { user } = useAuthStore();
  const { isDarkMode } = useThemeStore();
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [sender, setSender] = useState<User | null>(activeChatUser);

  useEffect(() => {
    if (!isMine && !activeChatUser && message.senderId) {
      const fetchSender = async () => {
        try {
          const userDoc = await getDoc(doc(db, 'users', message.senderId));
          if (userDoc.exists()) {
            setSender(userDoc.data() as User);
          }
        } catch (error) {
          console.error('Error fetching sender:', error);
        }
      };
      fetchSender();
    }
  }, [isMine, activeChatUser, message.senderId]);

  const canDelete = isMine && (Date.now() - message.createdAt < 24 * 60 * 60 * 1000) && !message.isRecalled;

  const handleRecall = async () => {
    if (!canDelete) return;

    try {
      await updateDoc(doc(db, 'messages', message.id), {
        isRecalled: true,
        text: 'This message was recalled',
        fileUrl: null,
        fileName: null,
        fileSize: null
      });

      // Update last message in chat if this was the last message
      const chatDoc = await getDoc(doc(db, 'chats', message.chatId));
      if (chatDoc.exists()) {
        const chatData = chatDoc.data();
        if (chatData.lastMessage && chatData.lastMessage.createdAt === message.createdAt) {
          await updateDoc(doc(db, 'chats', message.chatId), {
            'lastMessage.text': 'This message was recalled'
          });
        }
      }

      toast.success('Message recalled');
    } catch (error) {
      console.error('Error recalling message:', error);
      toast.error('Failed to recall message');
    }
  };

  const handleCopy = () => {
    if (message.text) {
      navigator.clipboard.writeText(message.text);
      toast.success('Copied to clipboard');
    }
  };

  useEffect(() => {
    if (!message.id) return;

    const q = collection(db, 'messages', message.id, 'reactions');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rs: Reaction[] = [];
      snapshot.forEach((doc) => {
        rs.push({ id: doc.id, ...doc.data() } as Reaction);
      });
      setReactions(rs);
    });

    return () => unsubscribe();
  }, [message.id]);

  const handleAddReaction = async (emojiData: any) => {
    if (!user || !user.uid) return;
    const emoji = emojiData.emoji;
    setShowReactionPicker(false);

    try {
      // Check if user already reacted with this emoji
      const existingReaction = reactions.find(r => r.userId === user.uid && r.emoji === emoji);
      
      if (existingReaction) {
        // Remove it if they click the same emoji again (toggle behavior)
        await deleteDoc(doc(db, 'messages', message.id, 'reactions', existingReaction.id));
      } else {
        await addDoc(collection(db, 'messages', message.id, 'reactions'), {
          emoji,
          userId: user.uid,
          createdAt: Date.now(),
        });
      }
    } catch (error) {
      console.error('Error handling reaction:', error);
    }
  };

  const toggleReaction = async (emoji: string) => {
    if (!user || !user.uid) return;
    
    const existingReaction = reactions.find(r => r.userId === user.uid && r.emoji === emoji);
    try {
      if (existingReaction) {
        await deleteDoc(doc(db, 'messages', message.id, 'reactions', existingReaction.id));
      } else {
        await addDoc(collection(db, 'messages', message.id, 'reactions'), {
          emoji,
          userId: user.uid,
          createdAt: Date.now(),
        });
      }
    } catch (error) {
      console.error('Error toggling reaction:', error);
    }
  };

  // Group reactions by emoji
  const groupedReactions = reactions.reduce((acc, curr) => {
    if (!acc[curr.emoji]) {
      acc[curr.emoji] = [];
    }
    acc[curr.emoji].push(curr.userId);
    return acc;
  }, {} as Record<string, string[]>);

  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} mb-1 group/msg relative`}>
      {!isMine && (
        <div className="w-8 h-8 mr-2 flex-shrink-0">
          {showAvatar && (
            <img 
              src={activeChatUser ? activeChatUser.avatar : sender?.avatar} 
              alt={activeChatUser ? activeChatUser.username : sender?.username} 
              className="w-8 h-8 rounded-full object-cover" 
            />
          )}
        </div>
      )}
      
      <div className={`max-w-[85%] sm:max-w-[70%] flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
        {!isMine && !activeChatUser && showAvatar && sender && (
          <span className="text-xs text-gray-500 dark:text-gray-400 ml-1 mb-1">{sender.username}</span>
        )}
        <div className="relative group">
          <div 
            className={`px-4 py-2.5 rounded-2xl shadow-sm transition-all hover:shadow-md relative ${
              isMine 
                ? (themeColor || 'bg-indigo-600') + ' text-white rounded-br-none' 
                : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-100 dark:border-gray-700 rounded-bl-none'
            } ${message.isRecalled ? 'opacity-70 italic' : ''}`}
          >
            {message.isRecalled ? (
              <p className="text-sm sm:text-base">This message was recalled</p>
            ) : (
              <>
                {message.type === 'text' && <p className="text-sm sm:text-base whitespace-pre-wrap break-words leading-relaxed">{message.text}</p>}
                
                {message.type === 'image' && (
                  <div 
                    className={`mt-1 mb-1 group relative overflow-hidden rounded-lg ${message.isUploading ? 'opacity-70' : 'cursor-pointer'}`}
                    onClick={() => !message.isUploading && setIsPreviewOpen(true)}
                  >
                    <img src={message.fileUrl} alt="Uploaded" loading="lazy" className="max-w-full h-auto rounded-lg max-h-80 object-contain transition-transform group-hover:scale-105" />
                    {!message.isUploading && (
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Maximize2 className="w-8 h-8 text-white drop-shadow-lg" />
                      </div>
                    )}
                    {message.isUploading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <div className="w-12 h-12 rounded-full border-4 border-white/30 border-t-white animate-spin"></div>
                        <span className="absolute text-xs font-bold text-white">{Math.round(message.uploadProgress || 0)}%</span>
                      </div>
                    )}
                  </div>
                )}
                
                {message.type === 'video' && (
                  <div className={`mt-1 mb-1 rounded-lg overflow-hidden relative ${message.isUploading ? 'opacity-70' : ''}`}>
                    <video src={message.fileUrl} controls={!message.isUploading} className="max-w-full h-auto rounded-lg max-h-80" />
                    {message.isUploading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <div className="w-12 h-12 rounded-full border-4 border-white/30 border-t-white animate-spin"></div>
                        <span className="absolute text-xs font-bold text-white">{Math.round(message.uploadProgress || 0)}%</span>
                      </div>
                    )}
                  </div>
                )}
                
                {message.type === 'file' && (
                  <a 
                    href={message.isUploading ? '#' : message.fileUrl} 
                    target={message.isUploading ? '_self' : '_blank'} 
                    rel="noopener noreferrer"
                    className={`flex items-center space-x-3 p-3 rounded-xl mt-1 relative overflow-hidden ${isMine ? 'bg-indigo-700/50 hover:bg-indigo-700' : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'} transition-all border border-transparent hover:border-white/20`}
                    onClick={(e) => message.isUploading && e.preventDefault()}
                  >
                    {message.isUploading && (
                      <div 
                        className="absolute top-0 left-0 h-full bg-white/10 transition-all duration-300"
                        style={{ width: `${message.uploadProgress || 0}%` }}
                      />
                    )}
                    <div className={`p-2 rounded-lg ${isMine ? 'bg-indigo-500' : 'bg-white dark:bg-gray-800'} relative z-10`}>
                      <File className={`w-5 h-5 ${isMine ? 'text-white' : 'text-indigo-600'}`} />
                    </div>
                    <div className="flex-1 min-w-0 relative z-10">
                      <p className="text-sm font-semibold truncate">{message.fileName}</p>
                      <p className="text-[10px] opacity-70 font-medium">
                        {message.isUploading 
                          ? `Uploading... ${Math.round(message.uploadProgress || 0)}%` 
                          : `${(message.fileSize! / 1024 / 1024).toFixed(2)} MB`}
                      </p>
                    </div>
                  </a>
                )}
              </>
            )}

            {/* Quick Reaction & Actions Button - Visible on hover/mobile */}
            {!message.isRecalled && (
              <div className={`absolute top-0 ${isMine ? '-left-24' : '-right-24'} opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center space-x-1 h-full`}>
                {message.type === 'text' && (
                  <button 
                    onClick={handleCopy}
                    className="p-1.5 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm text-gray-500 hover:text-indigo-500 transition-colors"
                    title="Copy text"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                )}
                <button 
                  onClick={() => setShowReactionPicker(!showReactionPicker)}
                  className="p-1.5 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm text-gray-500 hover:text-indigo-500 transition-colors"
                  title="React"
                >
                  <Smile className="w-4 h-4" />
                </button>
                {canDelete && (
                  <button 
                    onClick={handleRecall}
                    className="p-1.5 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm text-gray-400 hover:text-red-500 transition-colors"
                    title="Recall message"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Reaction Picker Popover */}
          {showReactionPicker && (
            <div className={`absolute z-50 bottom-full mb-2 ${isMine ? 'right-0' : 'left-0'}`}>
              <div className="fixed inset-0" onClick={() => setShowReactionPicker(false)} />
              <div className="relative">
                <EmojiPicker
                  onEmojiClick={handleAddReaction}
                  theme={isDarkMode ? Theme.DARK : Theme.LIGHT}
                  width={300}
                  height={400}
                  lazyLoadEmojis
                />
              </div>
            </div>
          )}
        </div>

        {/* Reactions Display */}
        {Object.keys(groupedReactions).length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
            {Object.entries(groupedReactions).map(([emoji, userIds]) => {
              const hasReacted = user && userIds.includes(user.uid);
              return (
                <button
                  key={emoji}
                  onClick={() => toggleReaction(emoji)}
                  className={`flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs transition-all border ${
                    hasReacted 
                      ? 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400' 
                      : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-500 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <span>{emoji}</span>
                  <span className="font-semibold">{userIds.length}</span>
                </button>
              );
            })}
            <button 
              onClick={() => setShowReactionPicker(true)}
              className="flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        )}

        <div className="flex items-center space-x-1 mt-1 px-1">
          <span className="text-[10px] text-gray-400 font-medium">
            {format(message.createdAt, 'HH:mm')}
          </span>
          {isMine && (
            <div className="flex items-center">
              <div className={`w-1 h-1 rounded-full ${message.seenBy.length > 1 ? 'bg-indigo-500' : 'bg-gray-300 dark:bg-gray-600'}`}></div>
            </div>
          )}
          <button 
            onClick={() => setShowReactionPicker(!showReactionPicker)}
            className="text-gray-400 hover:text-indigo-500 transition-colors ml-2 sm:hidden"
            title="React"
          >
            <Smile className="w-3 h-3" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isPreviewOpen && message.type === 'image' && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative max-w-5xl w-full h-full flex flex-col items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="absolute top-4 right-4 flex items-center space-x-4 z-[210]">
                <a 
                  href={message.fileUrl} 
                  download={message.fileName || 'image.png'}
                  className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors backdrop-blur-md"
                  title="Download"
                >
                  <Download className="w-6 h-6" />
                </a>
                <button 
                  onClick={() => setIsPreviewOpen(false)}
                  className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors backdrop-blur-md"
                  title="Close"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <img 
                src={message.fileUrl} 
                alt="Preview" 
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              />
              
              {message.fileName && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/40 backdrop-blur-md rounded-full text-white text-sm font-medium">
                  {message.fileName}
                </div>
              )}
            </motion.div>
            <div className="absolute inset-0 -z-10" onClick={() => setIsPreviewOpen(false)} />
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
