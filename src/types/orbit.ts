import type { Timestamp } from 'firebase/firestore';

export type MediaType = 'none' | 'image' | 'video';
export type PostVisibility = 'public' | 'followers' | 'community';
export type CommunityPrivacy = 'public' | 'private';
export type NotificationType =
  | 'follow'
  | 'like'
  | 'comment'
  | 'reply'
  | 'mention'
  | 'community_invite'
  | 'message';

export interface PublicUserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  location: string;
  website: string;
  interests: string[];
  isPrivate: boolean;
  profileCompleted: boolean;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PrivateUserAccount {
  uid: string;
  email: string;
  dateOfBirth: string;
  showDateOfBirth: boolean;
  updatedAt: Timestamp | null;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  content: string;
  mediaUrl: string;
  mediaType: MediaType;
  hashtags: string[];
  communityId: string;
  communityName: string;
  visibility: PostVisibility;
  likesCount: number;
  commentsCount: number;
  bookmarksCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  content: string;
  parentCommentId: string;
  createdAt: Timestamp | null;
}

export interface FollowRecord {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: Timestamp | null;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  createdAt: Timestamp | null;
  expiresAt: Timestamp | null;
}

export interface Community {
  id: string;
  name: string;
  nameLower: string;
  description: string;
  coverUrl: string;
  ownerId: string;
  ownerUsername: string;
  privacy: CommunityPrivacy;
  rules: string[];
  topics: string[];
  membersCount: number;
  postsCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CommunityMember {
  communityId: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  role: 'owner' | 'member';
  joinedAt: Timestamp | null;
}

export interface CommunityRequest {
  communityId: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  status: 'pending';
  createdAt: Timestamp | null;
}

export interface ConversationParticipantSummary {
  displayName: string;
  username: string;
  avatarUrl: string;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  participantProfiles: Record<string, ConversationParticipantSummary>;
  lastMessageText: string;
  lastMessageAt: Timestamp | null;
  lastMessageSenderId: string;
  unreadCounts: Record<string, number>;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  readBy: string[];
  deleted: boolean;
  createdAt: Timestamp | null;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorUsername: string;
  actorDisplayName: string;
  actorAvatarUrl: string;
  type: NotificationType;
  targetId: string;
  targetPreview: string;
  read: boolean;
  createdAt: Timestamp | null;
}

export type AppView =
  | 'home'
  | 'explore'
  | 'my-orbit'
  | 'circles'
  | 'messages'
  | 'notifications'
  | 'profile'
  | 'settings';
