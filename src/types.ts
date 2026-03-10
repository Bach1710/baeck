export type UserStatus = 'online' | 'offline' | 'lastSeen';

export interface User {
  uid: string;
  username: string;
  tag: string;
  fullTag: string;
  avatar: string;
  email: string;
  status: UserStatus;
  lastSeen: number;
  createdAt: number;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: FriendRequestStatus;
  createdAt: number;
}

export interface Friend {
  id: string; // usually a combined ID or just the document ID
  user1: string;
  user2: string;
  createdAt: number;
}

export interface Chat {
  id: string;
  participants: string[];
  lastMessage?: {
    text: string;
    createdAt: number;
    senderId: string;
  };
  updatedAt: number;
  isGroup?: boolean;
  groupName?: string;
  groupAvatar?: string;
  adminId?: string;
  unreadCount?: Record<string, number>;
  themeColor?: string;
}

export type MessageType = 'text' | 'image' | 'video' | 'file';

export interface Reaction {
  id: string;
  emoji: string;
  userId: string;
  createdAt: number;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  type: MessageType;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  createdAt: number;
  seenBy: string[];
  reactions?: Record<string, string[]>; // emoji -> list of userIds for quick display
  isUploading?: boolean;
  uploadProgress?: number;
  isRecalled?: boolean;
}
