import {
  addPostCommentToState,
  createInitialClothState,
} from '../src/cloths/demo_social/mockData';
import { fakeDelay } from '../src/void-kit/fakeDelay';
import { createMemoryStore } from '../src/void-kit/memoryStore';

describe('demo_social comment isolation & refresh reset race protection', () => {
  it('isolates comments per postId and keeps post.commentsCount synchronized', () => {
    const initial = createInitialClothState(42);
    const post1 = initial.posts.find((p) => p.id === 'post-1');
    const post2 = initial.posts.find((p) => p.id === 'post-2');
    expect(post1).toBeDefined();
    expect(post2).toBeDefined();

    const p1Before = initial.commentsByPostId['post-1'].length;
    const p2Before = initial.commentsByPostId['post-2'].length;
    expect(post1?.commentsCount).toBe(p1Before);
    expect(post2?.commentsCount).toBe(p2Before);

    const updated = addPostCommentToState(initial, 'post-1', '测试隔离评论');
    expect(updated.commentsByPostId['post-1'].length).toBe(p1Before + 1);
    expect(updated.commentsByPostId['post-1'][0].content).toBe('测试隔离评论');
    expect(updated.commentsByPostId['post-2'].length).toBe(p2Before);

    const p1After = updated.posts.find((p) => p.id === 'post-1');
    const p2After = updated.posts.find((p) => p.id === 'post-2');
    expect(p1After?.commentsCount).toBe(p1Before + 1);
    expect(p2After?.commentsCount).toBe(p2Before);
  });

  it('prevents stale in-flight refresh callback from polluting state after reset', async () => {
    const store = createMemoryStore(createInitialClothState, 42);
    let version = 1;
    const mounted = true;

    // Start refresh at version 1
    const reqVersion = version;
    store.setState((prev) => ({ ...prev, refreshing: true }));
    const pendingRefresh = fakeDelay(20).then(() => {
      if (!mounted || version !== reqVersion) {
        return;
      }
      store.setState((prev) => ({
        ...prev,
        refreshing: false,
        refreshCount: prev.refreshCount + 1,
      }));
    });

    // Reset happens before the 20ms delay resolves
    version += 1;
    store.reset(42);
    expect(store.getState().refreshing).toBe(false);
    expect(store.getState().refreshCount).toBe(0);

    await pendingRefresh;
    // Stale refresh must NOT increment refreshCount after reset
    expect(store.getState().refreshCount).toBe(0);
    expect(store.getState().refreshing).toBe(false);
  });

  it('uses canonical palette order for seed 42 feed cards and message avatars', () => {
    const state = createInitialClothState(42);
    expect(state.posts.map((p) => p.coverColor)).toEqual([
      '#FFE4E6',
      '#D8F3DC',
      '#DBEAFE',
      '#FEF3C7',
    ]);
    expect(state.messages.map((m) => m.avatarColor)).toEqual([
      '#FF2D55',
      '#3B82F6',
      '#10B981',
      '#F59E0B',
    ]);
  });
});
