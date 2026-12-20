import { createSeededRng } from '../../void-kit/seededRng';
import type { ClothComment, ClothMessage, ClothPost, ClothProfile, ClothState } from './types';

const SEED_POSTS: Omit<ClothPost, 'liked' | 'commentsCount'>[] = [
  {
    id: 'post-1',
    title: '老厂房改造的日光书店',
    excerpt: '红砖墙与落地书架相映，午后三点阳光斜穿过阅读区。',
    body: '保留了红砖拱窗与高挑天窗，午后阳光斜射在木质长桌上。\n点一杯冰美式翻完半本设计年鉴，整个人都安静下来。',
    author: '林微光',
    avatarColor: '#FB7185',
    coverColor: '#FFE4E6',
    tag: '精选推荐',
    likes: 128,
  },
  {
    id: 'post-2',
    title: '极简桌面改造：三件好物提升效率',
    excerpt: '收起多余线材，把屏幕抬高到视线水平，桌面立刻清爽一半。',
    body: '改造思路只有三步：做减法、调高度、分区域。\n三件核心物品分别是可调支架、桌面理线槽和素色桌垫。',
    author: '陈墨',
    avatarColor: '#40916C',
    coverColor: '#D8F3DC',
    tag: '数码桌面',
    likes: 256,
  },
  {
    id: 'post-3',
    title: '雨后滨江骑行色卡与穿搭灵感',
    excerpt: '灰蓝天空与湿润柏油路，配一件低饱和外套刚刚好。',
    body: '路线全长约十二公里，沿途有三处缓坡和两段林荫道。\n雨后空气通透，适合用低饱和配色记录城市光影。',
    author: '南枝',
    avatarColor: '#3B82F6',
    coverColor: '#DBEAFE',
    tag: '户外摄影',
    likes: 89,
  },
  {
    id: 'post-4',
    title: '周末轻徒步路线与便携装备清单',
    excerpt: '全程六公里，适合半日往返，七件装备轻松出行。',
    body: '从山脚出发沿石阶上行四十分钟到达观景平台，再缓降返回。\n建议早八点前出发，中午前下山避开午后日晒。',
    author: '山风',
    avatarColor: '#F59E0B',
    coverColor: '#FEF3C7',
    tag: '城市户外',
    likes: 194,
  },
];

const SEED_COMMENTS_BY_POST: Record<string, ClothComment[]> = {
  'post-1': [
    {
      id: 'c-1',
      author: '山风',
      content: '光影太治愈了，周末一定去现场打卡！',
      timeLabel: '5分钟前',
      likes: 8,
    },
    {
      id: 'c-2',
      author: '小满',
      content: '请问具体在几号园区？看着非常适合看书。',
      timeLabel: '12分钟前',
      likes: 5,
    },
  ],
  'post-2': [
    {
      id: 'c-3',
      author: '林微光',
      content: '理线槽装完真的清爽很多，求同款尺寸参考。',
      timeLabel: '20分钟前',
      likes: 6,
    },
  ],
  'post-3': [
    {
      id: 'c-4',
      author: '陈墨',
      content: '这组灰蓝加雾粉的色卡太耐看了！',
      timeLabel: '35分钟前',
      likes: 4,
    },
  ],
  'post-4': [
    {
      id: 'c-5',
      author: '南枝',
      content: '半日往返难度友好，周末正好去走一圈。',
      timeLabel: '1小时前',
      likes: 9,
    },
  ],
};

const SEED_MESSAGES: ClothMessage[] = [
  {
    id: 'm-1',
    sender: '互动通知',
    avatarColor: '#FF2D55',
    preview: '山风赞了你的笔记《日光书店》',
    timeLabel: '2分钟前',
    unread: 3,
  },
  {
    id: 'm-2',
    sender: '新增关注',
    avatarColor: '#3B82F6',
    preview: '小满关注了你',
    timeLabel: '15分钟前',
    unread: 1,
  },
  {
    id: 'm-3',
    sender: '陈墨',
    avatarColor: '#10B981',
    preview: '上次聊到的桌面支架清单我整理好啦',
    timeLabel: '1小时前',
    unread: 0,
  },
  {
    id: 'm-4',
    sender: '南枝',
    avatarColor: '#F59E0B',
    preview: '周六早上一起去滨江拍日出吗？',
    timeLabel: '昨天',
    unread: 0,
  },
];

const SEED_PROFILE: ClothProfile = {
  nickname: '魔法观察员',
  handle: '@magic_weaver · 离线镜像空间',
  bio: '记录城市日常、极简交互与移动端视觉细节',
  following: 48,
  followers: 1260,
  totalLikes: 5420,
};

export function createInitialClothState(seed: number): ClothState {
  const rng = createSeededRng(seed);
  const commentsByPostId: Record<string, ClothComment[]> = {};
  for (const [postId, list] of Object.entries(SEED_COMMENTS_BY_POST)) {
    commentsByPostId[postId] = list.map((c) => ({ ...c }));
  }

  const orderedPosts = seed === 42 ? SEED_POSTS : rng.shuffle(SEED_POSTS);
  const posts: ClothPost[] = orderedPosts.map((item) => ({
    ...item,
    likes: seed === 42 ? item.likes : Math.max(1, item.likes + rng.nextInt(-12, 24)),
    liked: false,
    commentsCount: (commentsByPostId[item.id] ?? []).length,
  }));

  return {
    activeTab: 'feed',
    selectedPostId: null,
    refreshing: false,
    refreshCount: 0,
    posts,
    commentsByPostId,
    messages: SEED_MESSAGES.map((m) => ({ ...m })),
    profile: { ...SEED_PROFILE },
  };
}

export function addPostCommentToState(
  prev: ClothState,
  postId: string,
  text: string
): ClothState {
  const clean = text.trim();
  if (!clean) {
    return prev;
  }
  const existing = prev.commentsByPostId[postId] ?? [];
  const nextComment: ClothComment = {
    id: `c-${postId}-${existing.length + 1}`,
    author: prev.profile.nickname,
    content: clean,
    timeLabel: '刚刚',
    likes: 1,
  };
  const nextList = [nextComment, ...existing];
  return {
    ...prev,
    commentsByPostId: {
      ...prev.commentsByPostId,
      [postId]: nextList,
    },
    posts: prev.posts.map((p) =>
      p.id === postId ? { ...p, commentsCount: nextList.length } : p
    ),
  };
}
