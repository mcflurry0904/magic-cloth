import React, { useCallback, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MagicClothDefinition, MagicClothProps } from '../../host/registry';
import { fakeDelay } from '../../void-kit/fakeDelay';
import { createMemoryStore, useMemoryStore } from '../../void-kit/memoryStore';
import { createSeededRng } from '../../void-kit/seededRng';
import { createInitialClothState } from './mockData';
import { DetailView } from './screens/DetailView';
import { FeedView } from './screens/FeedView';
import { MessagesView } from './screens/MessagesView';
import { ProfileView } from './screens/ProfileView';
import { CLOTH_THEME, type ClothTabRoute } from './types';

function GeneratedClothView({
  seed,
  resetNonce,
  initialRoute,
  onInteractionStep,
}: MagicClothProps): React.JSX.Element {
  const store = useMemo(
    () => createMemoryStore(createInitialClothState, seed),
    [seed]
  );
  const state = useMemoryStore(store);

  useEffect(() => {
    const next = store.reset(seed);
    if (initialRoute === 'detail' && next.posts.length > 0) {
      store.setState((prev) => ({ ...prev, selectedPostId: prev.posts[0].id }));
    } else if (initialRoute === 'messages' || initialRoute === 'profile' || initialRoute === 'feed') {
      store.setState((prev) => ({ ...prev, activeTab: initialRoute, selectedPostId: null }));
    }
  }, [store, seed, resetNonce, initialRoute]);

  const handleToggleLike = useCallback(
    (postId: string) => {
      onInteractionStep?.();
      store.setState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) =>
          p.id === postId
            ? { ...p, liked: !p.liked, likes: p.liked ? p.likes - 1 : p.likes + 1 }
            : p
        ),
      }));
    },
    [store, onInteractionStep]
  );

  const handleSelectPost = useCallback(
    (postId: string) => {
      onInteractionStep?.();
      store.setState((prev) => ({ ...prev, selectedPostId: postId }));
    },
    [store, onInteractionStep]
  );

  const handleBack = useCallback(() => {
    onInteractionStep?.();
    store.setState((prev) => ({ ...prev, selectedPostId: null }));
  }, [store, onInteractionStep]);

  const handleRefresh = useCallback(() => {
    onInteractionStep?.();
    store.setState((prev) => ({ ...prev, refreshing: true }));
    const rng = createSeededRng(seed + store.getState().refreshCount + 1);
    void fakeDelay(420, rng, 0.2).then(() => {
      store.setState((prev) => ({
        ...prev,
        refreshing: false,
        refreshCount: prev.refreshCount + 1,
        posts: rng.shuffle(prev.posts),
      }));
    });
  }, [store, seed, onInteractionStep]);

  const handleAddComment = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      onInteractionStep?.();
      store.setState((prev) => ({
        ...prev,
        comments: [
          {
            id: `c-${prev.comments.length + 1}`,
            author: prev.profile.nickname,
            content: clean,
            timeLabel: '刚刚',
            likes: 1,
          },
          ...prev.comments,
        ],
      }));
    },
    [store, onInteractionStep]
  );

  const handleMarkRead = useCallback(
    (messageId: string) => {
      onInteractionStep?.();
      store.setState((prev) => ({
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === messageId ? { ...m, unread: 0 } : m
        ),
      }));
    },
    [store, onInteractionStep]
  );

  const handleSwitchTab = useCallback(
    (tab: ClothTabRoute) => {
      onInteractionStep?.();
      store.setState((prev) => ({ ...prev, activeTab: tab, selectedPostId: null }));
    },
    [store, onInteractionStep]
  );

  const selectedPost = state.selectedPostId
    ? state.posts.find((p) => p.id === state.selectedPostId) ?? null
    : null;

  if (selectedPost) {
    return (
      <DetailView
        post={selectedPost}
        comments={state.comments}
        onBack={handleBack}
        onToggleLike={handleToggleLike}
        onAddComment={handleAddComment}
      />
    );
  }

  const totalUnread = state.messages.reduce((sum, m) => sum + m.unread, 0);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {state.activeTab === 'feed' && (
          <FeedView
            posts={state.posts}
            refreshing={state.refreshing}
            onRefresh={handleRefresh}
            onSelectPost={handleSelectPost}
            onToggleLike={handleToggleLike}
          />
        )}
        {state.activeTab === 'messages' && (
          <MessagesView messages={state.messages} onMarkRead={handleMarkRead} />
        )}
        {state.activeTab === 'profile' && (
          <ProfileView
            profile={state.profile}
            posts={state.posts}
            onSelectPost={handleSelectPost}
          />
        )}
      </View>

      <View style={styles.tabBar}>
        {([
          ['feed', '首页'],
          ['messages', totalUnread > 0 ? `消息 (${totalUnread})` : '消息'],
          ['profile', '我的'],
        ] as Array<[ClothTabRoute, string]>).map(([tabKey, label]) => {
          const active = state.activeTab === tabKey;
          return (
            <Pressable
              key={tabKey}
              onPress={() => handleSwitchTab(tabKey)}
              style={styles.tabItem}
            >
              <View style={[styles.tabDot, active && styles.tabDotActive]} />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CLOTH_THEME.background,
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: CLOTH_THEME.surface,
    borderTopWidth: 1,
    borderTopColor: CLOTH_THEME.border,
    paddingTop: 8,
    paddingBottom: 14,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabDot: {
    width: 18,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#D1D5DB',
    marginBottom: 4,
  },
  tabDotActive: {
    backgroundColor: CLOTH_THEME.primary,
  },
  tabLabel: {
    fontSize: 12,
    color: CLOTH_THEME.text_secondary,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: CLOTH_THEME.primary,
    fontWeight: '700',
  },
});

export const demo_socialCloth: MagicClothDefinition = {
  id: "demo_social",
  name: "灵感社区",
  description: "一款 100% 离线、确定性随机种子的图文灵感社区演示应用：浏览发现流、查看笔记详情与评论、处理消息会话、管理个人主页，并在浏览过程中触发限时福利广告弹窗。",
  version: "0.1.0",
  defaultSeed: 42,
  popups: [
  {
    "id": "promo_ad_1",
    "kind": "ad",
    "title": "创作者灵感激励周",
    "subtitle": "发布笔记即可领取离线礼包，限量 500 份，先到先得",
    "ctaText": "立即领取",
    "badgeText": "限时福利",
    "accentColor": "#FF2D55",
    "trigger": {
      "type": "steps",
      "afterSteps": 3
    },
    "once": true
  }
],
  Component: GeneratedClothView,
};
