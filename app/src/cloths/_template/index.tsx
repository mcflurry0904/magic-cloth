import React, { useCallback, useEffect, useMemo, useRef } from 'react';

import type { MagicClothDefinition, MagicClothProps } from '../../host/registry';
import { fakeDelay } from '../../void-kit/fakeDelay';
import { createMemoryStore, useMemoryStore } from '../../void-kit/memoryStore';
import { createSeededRng } from '../../void-kit/seededRng';
import { DetailScreen } from './DetailScreen';
import { FeedScreen } from './FeedScreen';
import { createInitialTemplateState } from './mockData';

function TemplateClothView({
  seed,
  resetNonce,
  initialRoute,
  onInteractionStep,
}: MagicClothProps): React.JSX.Element {
  const store = useMemo(
    () => createMemoryStore(createInitialTemplateState, seed),
    [seed]
  );
  const state = useMemoryStore(store);
  const mountedRef = useRef<boolean>(true);
  const versionRef = useRef<number>(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    versionRef.current += 1;
    const next = store.reset(seed);
    if (initialRoute === 'detail' && next.posts.length > 0) {
      store.setState((prev) => ({ ...prev, selectedPostId: prev.posts[0].id }));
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
    const reqVersion = versionRef.current;
    onInteractionStep?.();
    store.setState((prev) => ({ ...prev, refreshing: true }));
    const rng = createSeededRng(seed + store.getState().refreshCount + 1);
    void fakeDelay(450, rng, 0.2).then(() => {
      if (!mountedRef.current || versionRef.current !== reqVersion) {
        return;
      }
      store.setState((prev) => ({
        ...prev,
        refreshing: false,
        refreshCount: prev.refreshCount + 1,
        posts: rng.shuffle(prev.posts),
      }));
    });
  }, [store, seed, onInteractionStep]);

  const selectedPost = state.selectedPostId
    ? state.posts.find((p) => p.id === state.selectedPostId) ?? null
    : null;

  if (selectedPost) {
    return (
      <DetailScreen
        post={selectedPost}
        onBack={handleBack}
        onToggleLike={handleToggleLike}
      />
    );
  }

  return (
    <FeedScreen
      posts={state.posts}
      refreshing={state.refreshing}
      onRefresh={handleRefresh}
      onSelectPost={handleSelectPost}
      onToggleLike={handleToggleLike}
    />
  );
}

export const templateCloth: MagicClothDefinition = {
  id: '_template',
  name: '样板灵感社区',
  description: '2 页手写精简样板布（信息流 + 详情页，含点赞、下拉刷新与突发弹窗）',
  version: '0.1.0',
  defaultSeed: 42,
  popups: [
    {
      id: 'template-promo-ad',
      kind: 'ad',
      title: '新人灵感周 · 限时专属福利',
      subtitle: '完成今日浏览即可解锁精选主题色卡（纯本地模拟弹窗）',
      ctaText: '立即领取',
      badgeText: '限时推荐',
      accentColor: '#FF2D55',
      trigger: { type: 'steps', afterSteps: 3 },
      once: true,
    },
  ],
  Component: TemplateClothView,
};
