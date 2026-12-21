import React from 'react';
import type { MagicClothDefinition } from '../../host/registry';
import { ClothRouter } from '../../void-kit/ClothRouter';
import { initialSession } from './model';
import { mockData } from './mockData';
import { CLOTH_THEME, type Route } from './types';
import { MessagesView } from './screens/MessagesView';
import { SearchView } from './screens/SearchView';
import { AddFriendView } from './screens/AddFriendView';
import { ChatView } from './screens/ChatView';
import { ContactsView } from './screens/ContactsView';

const screens = {
  messages: MessagesView,
  search: SearchView,
  add_friend: AddFriendView,
  chat: ChatView,
  contacts: ContactsView,
};
const tabs = { messages: '消息', contacts: '联系人' };

export const qqCloth: MagicClothDefinition = {
  id: 'qq',
  name: 'QQ',
  description: '消息、找人、搜索与群聊',
  version: '0.1.0',
  defaultSeed: 42,
  popups: [],
  Component: (props) => (
    <ClothRouter<Route, typeof mockData>
      {...props}
      screens={screens}
      customTabs
      initialize={initialSession}
      backgrounds={{
        messages: '#E7EEFC',
        contacts: '#E7EEFC',
        chat: '#EBEBEE',
        search: '#FAFAFB',
        add_friend: '#FAFAFB',
      }}
      tabs={tabs}
      initial="messages"
      data={mockData}
      accent={CLOTH_THEME.primary}
    />
  ),
};
