import { create } from 'zustand';
import { Chat, Message, User } from '../types';

interface ChatState {
  activeChat: Chat | null;
  activeChatUser: User | null; // For 1-on-1 chats
  setActiveChat: (chat: Chat | null, user?: User | null) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  activeChat: null,
  activeChatUser: null,
  setActiveChat: (chat, user = null) => set({ activeChat: chat, activeChatUser: user }),
}));
