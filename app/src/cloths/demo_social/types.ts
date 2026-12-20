export type ClothTabRoute = 'feed' | 'messages' | 'profile';
export type ClothActiveRoute = ClothTabRoute | 'detail';

export interface ClothPost {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  author: string;
  avatarColor: string;
  coverColor: string;
  tag: string;
  likes: number;
  liked: boolean;
  commentsCount: number;
}

export interface ClothComment {
  id: string;
  author: string;
  content: string;
  timeLabel: string;
  likes: number;
}

export interface ClothMessage {
  id: string;
  sender: string;
  avatarColor: string;
  preview: string;
  timeLabel: string;
  unread: number;
}

export interface ClothProfile {
  nickname: string;
  handle: string;
  bio: string;
  following: number;
  followers: number;
  totalLikes: number;
}

export interface ClothState {
  activeTab: ClothTabRoute;
  selectedPostId: string | null;
  refreshing: boolean;
  refreshCount: number;
  posts: ClothPost[];
  commentsByPostId: Record<string, ClothComment[]>;
  messages: ClothMessage[];
  profile: ClothProfile;
}

export interface FeedViewProps {
  posts: ClothPost[];
  refreshing: boolean;
  onRefresh: () => void;
  onSelectPost: (postId: string) => void;
  onToggleLike: (postId: string) => void;
}

export interface DetailViewProps {
  post: ClothPost;
  comments: ClothComment[];
  onBack: () => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (text: string) => void;
}

export interface MessagesViewProps {
  messages: ClothMessage[];
  onMarkRead: (messageId: string) => void;
}

export interface ProfileViewProps {
  profile: ClothProfile;
  posts: ClothPost[];
  onSelectPost: (postId: string) => void;
}

export const CLOTH_THEME = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  primary: '#FF2D55',
  secondary: '#111827',
  text_primary: '#111827',
  text_secondary: '#6B7280',
  border: '#E5E7EB',
} as const;
