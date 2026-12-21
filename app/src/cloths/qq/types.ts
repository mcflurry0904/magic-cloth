import type { ScreenProps } from '../../void-kit/ClothRouter';
import type { mockData } from './mockData';

export type Route = 'messages' | 'search' | 'add_friend' | 'chat' | 'contacts';
export type Props = ScreenProps<Route, typeof mockData>;
export type MessagesViewProps = Props;
export type SearchViewProps = Props;
export type AddFriendViewProps = Props;
export type ChatViewProps = Props;
export type ContactsViewProps = Props;

export const CLOTH_THEME = {
  background: '#EFEFF2',
  surface: '#FFFFFF',
  primary: '#0099FF',
  secondary: '#111827',
  text_primary: '#16171A',
  text_secondary: '#8E8E93',
  border: '#E5E7EB',
} as const;
