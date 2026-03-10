import React, { useState, useEffect, useRef, useCallback } from 'react';
import { collection, query, where, onSnapshot, orderBy, addDoc, serverTimestamp, updateDoc, doc, increment, setDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase/config';
import { useAuthStore } from '../store/useAuthStore';
import { useChatStore } from '../store/useChatStore';
import { Message, MessageType } from '../types';
import { format } from 'date-fns';
import { Send, Paperclip, Image as ImageIcon, File, Smile, Menu, MoreVertical, Phone, Video, UploadCloud, Sun, Moon, User as UserIcon, Palette, Check } from 'lucide-react';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { useThemeStore } from '../store/useThemeStore';
import toast from 'react-hot-toast';
import { useDropzone } from 'react-dropzone';
import imageCompression from 'browser-image-compression';

import MessageItem from './MessageItem';
import UserModal from './UserModal';

const CHAT_THEMES = [
  { name: 'Indigo', color: 'bg-indigo-600', text: 'text-indigo-600', hex: '#4f46e5' },
  { name: 'Rose', color: 'bg-rose-600', text: 'text-rose-600', hex: '#e11d48' },
  { name: 'Emerald', color: 'bg-emerald-600', text: 'text-emerald-600', hex: '#059669' },
  { name: 'Amber', color: 'bg-amber-600', text: 'text-amber-600', hex: '#d97706' },
  { name: 'Sky', color: 'bg-sky-600', text: 'text-sky-600', hex: '#0284c7' },
  { name: 'Violet', color: 'bg-violet-600', text: 'text-violet-600', hex: '#7c3aed' },
  { name: 'Fuchsia', color: 'bg-fuchsia-600', text: 'text-fuchsia-600', hex: '#c026d3' },
  { name: 'Teal', color: 'bg-teal-600', text: 'text-teal-600', hex: '#0d9488' },
  { name: 'Cyan', color: 'bg-cyan-600', text: 'text-cyan-600', hex: '#0891b2' },
  { name: 'Lime', color: 'bg-lime-600', text: 'text-lime-600', hex: '#65a30d' },
  { name: 'Orange', color: 'bg-orange-600', text: 'text-orange-600', hex: '#ea580c' },
  { name: 'Pink', color: 'bg-pink-600', text: 'text-pink-600', hex: '#db2777' },
];

export default function ChatArea({ onMenuClick }: { onMenuClick: () => void }) {
  const { user } = useAuthStore();
  const { activeChat, activeChatUser } = useChatStore();
  const { isDarkMode } = useThemeStore();
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [uploadingMessages, setUploadingMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!activeChat || !activeChat.id || !user) return;

    // Reset unread count for current user
    const resetUnread = async () => {
      if (activeChat.id === 'global_chat_room') return;
      try {
        await updateDoc(doc(db, 'chats', activeChat.id), {
          [`unreadCount.${user.uid}`]: 0
        });
      } catch (error) {
        console.error('Error resetting unread count:', error);
      }
    };
    resetUnread();

    const q = query(
      collection(db, 'messages'),
      where('chatId', '==', activeChat.id)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs: Message[] = [];
      snapshot.forEach((doc) => {
        msgs.push({ id: doc.id, ...doc.data() } as Message);
      });
      
      // Sort messages client-side to avoid requiring a composite index
      msgs.sort((a, b) => a.createdAt - b.createdAt);
      
      setMessages(msgs);
      scrollToBottom();
      
      // If chat is active and new messages arrive, reset unread count again
      if (snapshot.docChanges().some(change => change.type === 'added')) {
        resetUnread();
      }
    });

    return () => unsubscribe();
  }, [activeChat?.id, user?.uid]);

  useEffect(() => {
    if (!activeChat || !activeChat.id || !user) return;

    const q = query(
      collection(db, 'typing'),
      where('chatId', '==', activeChat.id)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const typing: string[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.userId !== user.uid && data.isTyping && Date.now() - data.updatedAt < 5000) {
          typing.push(data.username);
        }
      });
      setTypingUsers(typing);
    });

    return () => unsubscribe();
  }, [activeChat?.id, user?.uid]);

  const handleTyping = async (isTypingNow: boolean) => {
    if (!activeChat || !activeChat.id || !user || !user.uid) return;

    try {
      await setDoc(doc(db, 'typing', `${activeChat.id}_${user.uid}`), {
        chatId: activeChat.id,
        userId: user.uid,
        username: user.username,
        isTyping: isTypingNow,
        updatedAt: Date.now(),
      });
    } catch (error) {
      console.error('Error updating typing status:', error);
    }
  };

  const onTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewMessage(e.target.value);
    
    if (!isTyping) {
      setIsTyping(true);
      handleTyping(true);
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      handleTyping(false);
    }, 3000);
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newMessage.trim() || !activeChat || !activeChat.id || !user || !user.uid) return;

    const text = newMessage.trim();
    setNewMessage('');
    setShowEmojiPicker(false);

    try {
      await addDoc(collection(db, 'messages'), {
        chatId: activeChat.id,
        senderId: user.uid,
        type: 'text',
        text,
        createdAt: Date.now(),
        seenBy: [user.uid],
      });

      const unreadUpdates: any = {};
      if (activeChat.id !== 'global_chat_room' && activeChat.participants) {
        activeChat.participants.forEach(pid => {
          if (pid !== user.uid) {
            unreadUpdates[`unreadCount.${pid}`] = increment(1);
          }
        });
      }

      await updateDoc(doc(db, 'chats', activeChat.id), {
        lastMessage: {
          text,
          createdAt: Date.now(),
          senderId: user.uid,
        },
        updatedAt: Date.now(),
        ...unreadUpdates
      });
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Failed to send message');
    }
  };

  const uploadFile = async (file: File) => {
    if (!activeChat || !activeChat.id || !user || !user.uid) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Determine file type
      let type: MessageType = 'file';
      let folder = 'files';
      
      if (file.type.startsWith('image/')) {
        type = 'image';
        folder = 'images';
      } else if (file.type.startsWith('video/')) {
        type = 'video';
        folder = 'videos';
      }

      const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const previewUrl = URL.createObjectURL(file);
      
      const tempMessage: Message = {
        id: tempId,
        chatId: activeChat.id,
        senderId: user.uid,
        type,
        fileUrl: previewUrl,
        fileName: file.name,
        fileSize: file.size,
        createdAt: Date.now(),
        seenBy: [user.uid],
        isUploading: true,
        uploadProgress: 0
      };

      setUploadingMessages(prev => [...prev, tempMessage]);
      scrollToBottom();

      let fileToUpload = file;
      if (type === 'image') {
        // Compress image to speed up upload
        try {
          const options = {
            maxSizeMB: 0.2,
            maxWidthOrHeight: 800,
            useWebWorker: false
          };
          fileToUpload = await imageCompression(file, options);
        } catch (error) {
          console.error('Error compressing image:', error);
          // Fallback to original file if compression fails
        }
      }

      const storageRef = ref(storage, `${folder}/${activeChat.id}/${Date.now()}_${fileToUpload.name}`);
      const uploadTask = uploadBytesResumable(storageRef, fileToUpload);

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadProgress(progress);
          setUploadingMessages(prev => 
            prev.map(msg => msg.id === tempId ? { ...msg, uploadProgress: progress } : msg)
          );
        },
        (error) => {
          console.error('Upload error:', error);
          toast.error('Upload failed');
          setUploadingMessages(prev => prev.filter(msg => msg.id !== tempId));
          setIsUploading(false);
          URL.revokeObjectURL(previewUrl);
        },
        async () => {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          
          await addDoc(collection(db, 'messages'), {
            chatId: activeChat.id,
            senderId: user.uid,
            type,
            fileUrl: downloadURL,
            fileName: file.name,
            fileSize: file.size,
            createdAt: Date.now(),
            seenBy: [user.uid],
          });

          const unreadUpdates: any = {};
          if (activeChat.id !== 'global_chat_room' && activeChat.participants) {
            activeChat.participants.forEach(pid => {
              if (pid !== user.uid) {
                unreadUpdates[`unreadCount.${pid}`] = increment(1);
              }
            });
          }

          await updateDoc(doc(db, 'chats', activeChat.id), {
            lastMessage: {
              text: `Sent a ${type}`,
              createdAt: Date.now(),
              senderId: user.uid,
            },
            updatedAt: Date.now(),
            ...unreadUpdates
          });

          setUploadingMessages(prev => prev.filter(msg => msg.id !== tempId));
          setIsUploading(false);
          setUploadProgress(0);
          URL.revokeObjectURL(previewUrl);
        }
      );
    } catch (error) {
      console.error('Error uploading file:', error);
      toast.error('Failed to upload file');
      setIsUploading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      Array.from(files).forEach(file => uploadFile(file));
    }
  };

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      acceptedFiles.forEach(file => uploadFile(file));
    }
  }, [activeChat, user]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop,
    noClick: true,
    noKeyboard: true
  });

  const onEmojiClick = (emojiObject: any) => {
    setNewMessage((prev) => prev + emojiObject.emoji);
  };

  const updateChatTheme = async (themeColor: string) => {
    if (!activeChat) return;
    try {
      await updateDoc(doc(db, 'chats', activeChat.id), {
        themeColor
      });
      useChatStore.getState().setActiveChat({ ...activeChat, themeColor }, activeChatUser);
      setShowThemePicker(false);
      toast.success('Chat theme updated');
    } catch (error) {
      console.error('Error updating theme:', error);
      toast.error('Failed to update theme');
    }
  };

  if (!activeChat) return null;

  const displayName = activeChat.isGroup ? activeChat.groupName : activeChatUser?.username;
  const displayAvatar = activeChat.isGroup ? activeChat.groupAvatar || `https://api.dicebear.com/7.x/initials/svg?seed=${activeChat.groupName}` : activeChatUser?.avatar;
  const displayStatus = activeChat.id === 'global_chat_room' 
    ? 'Public Community' 
    : activeChat.isGroup 
        ? `${activeChat.participants?.length || 0} members` 
        : activeChatUser?.status === 'online' ? 'Online' : 'Offline';

  return (
    <div {...getRootProps()} className="flex flex-col h-full bg-white dark:bg-gray-900 relative outline-none">
      <input {...getInputProps()} />
      
      {isDragActive && (
        <div className="absolute inset-0 z-50 bg-indigo-500/20 backdrop-blur-sm flex items-center justify-center border-4 border-dashed border-indigo-500 rounded-lg m-4">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-xl flex flex-col items-center">
            <UploadCloud className="w-16 h-16 text-indigo-500 mb-4" />
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">Drop files here</h3>
            <p className="text-gray-500 dark:text-gray-400 mt-2">Release to upload to this chat</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm z-10">
        <div className="flex items-center space-x-4">
          <button onClick={onMenuClick} className="md:hidden p-2 -ml-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex items-center space-x-4 cursor-pointer group" onClick={() => !activeChat.isGroup && setIsUserModalOpen(true)}>
            <div className="relative">
              <img src={displayAvatar} alt={displayName} className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 object-cover ring-2 ring-transparent group-hover:ring-indigo-500 transition-all" />
              {!activeChat.isGroup && activeChatUser && (
                <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-gray-900 ${activeChatUser.status === 'online' ? 'bg-green-500' : 'bg-gray-500'}`}></div>
              )}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white leading-tight group-hover:text-indigo-500 transition-colors">{displayName}</h2>
                {!activeChat.isGroup && activeChatUser && (
                  <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">#{activeChatUser.tag}</span>
                )}
              </div>
              <div className="flex items-center space-x-1">
                <div className={`w-1.5 h-1.5 rounded-full ${activeChatUser?.status === 'online' ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{displayStatus}</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <div className="relative">
            <button 
              onClick={() => setShowThemePicker(!showThemePicker)}
              className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
              title="Chat Theme"
            >
              <Palette className="w-5 h-5" />
            </button>
            {showThemePicker && (
              <div className="absolute right-0 mt-2 p-3 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 z-50 min-w-[200px]">
                <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3 px-1">Chat Theme</h3>
                <div className="grid grid-cols-4 gap-2">
                  {CHAT_THEMES.map((theme) => (
                    <button
                      key={theme.name}
                      onClick={() => updateChatTheme(theme.color)}
                      className={`w-10 h-10 rounded-xl ${theme.color} flex items-center justify-center transition-transform hover:scale-110 active:scale-95 shadow-sm`}
                      title={theme.name}
                    >
                      {activeChat.themeColor === theme.color && (
                        <Check className="w-5 h-5 text-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button onClick={() => useThemeStore.getState().toggleTheme()} className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
            {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <div className="h-6 w-px bg-gray-200 dark:border-gray-800 mx-1 hidden sm:block"></div>
          <button className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors hidden sm:block">
            <Phone className="w-5 h-5" />
          </button>
          <button className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors hidden sm:block">
            <Video className="w-5 h-5" />
          </button>
          <button className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </div>

      <UserModal 
        user={activeChatUser || null} 
        isOpen={isUserModalOpen} 
        onClose={() => setIsUserModalOpen(false)} 
      />

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 dark:bg-gray-900/50 scroll-smooth">
        {messages.map((msg, index) => {
          const isMine = msg.senderId === user?.uid;
          const showAvatar = !isMine && (index === 0 || messages[index - 1].senderId !== msg.senderId);
          const showDate = index === 0 || format(messages[index - 1].createdAt, 'yyyy-MM-dd') !== format(msg.createdAt, 'yyyy-MM-dd');
          
          return (
            <React.Fragment key={msg.id}>
              {showDate && (
                <div className="flex justify-center my-6">
                  <span className="px-3 py-1 rounded-full bg-gray-200 dark:bg-gray-800 text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {format(msg.createdAt, 'MMMM d, yyyy')}
                  </span>
                </div>
              )}
              <MessageItem 
                message={msg}
                isMine={isMine}
                showAvatar={showAvatar}
                activeChatUser={activeChatUser}
                themeColor={activeChat.themeColor}
              />
            </React.Fragment>
          );
        })}
        {uploadingMessages.map((msg) => (
          <MessageItem 
            key={msg.id}
            message={msg}
            isMine={true}
            showAvatar={false}
            activeChatUser={activeChatUser}
            themeColor={activeChat.themeColor}
          />
        ))}
        {typingUsers.length > 0 && (
          <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400 italic animate-pulse">
            <div className="flex space-x-1">
              <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce"></div>
              <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce [animation-delay:0.4s]"></div>
            </div>
            <span>{typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 sm:p-4 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 relative">
        {isUploading && (
          <div className="absolute top-0 left-0 w-full h-1 bg-gray-200 dark:bg-gray-700 -mt-1">
            <div 
              className={`h-full ${activeChat.themeColor || 'bg-indigo-500'} transition-all duration-300 ease-out`}
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}
        
        {showEmojiPicker && (
          <div className="absolute bottom-full right-4 mb-2 z-50 shadow-2xl rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
            <EmojiPicker 
              onEmojiClick={onEmojiClick} 
              theme={isDarkMode ? Theme.DARK : Theme.LIGHT}
              lazyLoadEmojis={true}
              searchDisabled={true}
              skinTonesDisabled={true}
            />
          </div>
        )}

        <form onSubmit={handleSendMessage} className="flex items-end space-x-2">
          <div className="flex items-center space-x-1 sm:space-x-2 pb-1">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
              multiple
              accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-full transition-colors"
              title="Attach file"
            >
              <Paperclip className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 relative bg-gray-100 dark:bg-gray-800 rounded-2xl border border-transparent focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all">
            <textarea
              value={newMessage}
              onChange={onTextChange}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="Message..."
              className="w-full bg-transparent text-gray-900 dark:text-white px-4 py-3 max-h-32 min-h-[44px] resize-none outline-none scrollbar-hide"
              rows={1}
            />
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="absolute right-2 bottom-2 p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full transition-colors"
            >
              <Smile className="w-5 h-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={!newMessage.trim() || isUploading}
            className={`p-3 ${activeChat.themeColor || 'bg-indigo-600'} hover:opacity-90 text-white rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 shadow-sm`}
          >
            <Send className="w-5 h-5 ml-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
