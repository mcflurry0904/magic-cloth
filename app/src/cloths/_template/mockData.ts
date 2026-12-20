import { createSeededRng } from '../../void-kit/seededRng';
import type { TemplatePost, TemplateState } from './types';

const BASE_POSTS: Omit<TemplatePost, 'likes' | 'liked'>[] = [
  {
    id: 'tpl-1',
    title: '清晨街角手冲咖啡馆的极简动线观察',
    excerpt: '浅烘豆子配温润木纹吧台，三分钟出杯的顺滑交互体验。',
    body: '从推门进店到扫码下单，整个空间的动线没有任何多余干扰。吧台高度刚好齐腰，手冲注水时的节奏感和移动端下拉刷新如出一辙。',
    author: '林微光',
    tag: '城市灵感',
    coverColor: '#FFE4E6',
    avatarColor: '#FB7185',
    comments: [
      { id: 'c-1', author: '山风', text: '这个配色和留白看着好舒服！', time: '5分钟前' },
      { id: 'c-2', author: '小满', text: '周末准备去打卡，顺便测下动线。', time: '12分钟前' },
    ],
  },
  {
    id: 'tpl-2',
    title: '旧书店淘到的 90 年代工业设计年鉴',
    excerpt: '实体按键的清脆回弹，至今仍是触屏动效最好的老师。',
    body: '翻开泛黄的页面，每一台便携随身听的按键布局都在强调盲操可达性。圆角半径、对比度与视觉层级在三十年前就已经极其成熟。',
    author: '陈墨',
    tag: '设计考古',
    coverColor: '#E0F2FE',
    avatarColor: '#38BDF8',
    comments: [
      { id: 'c-3', author: '阿青', text: '实体按键的阻尼感真的无可替代。', time: '18分钟前' },
    ],
  },
  {
    id: 'tpl-3',
    title: '雨夜高架桥下的暖黄钠灯色彩笔记',
    excerpt: '高对比暗部搭配一点点珊瑚红，画面立刻有了呼吸感。',
    body: '刚下过雨的沥青路面像一面低饱和反光镜，把远处的车尾灯拉成柔和的色带。记录下这组色卡，准备放进下一套界面配色里。',
    author: '南枝',
    tag: '视觉色卡',
    coverColor: '#FEF3C7',
    avatarColor: '#F59E0B',
    comments: [
      { id: 'c-4', author: '拾光', text: '色卡绝了，求一个暗色主题参考！', time: '32分钟前' },
    ],
  },
];

export function createInitialTemplateState(seed: number): TemplateState {
  const rng = createSeededRng(seed);
  const shuffled = rng.shuffle(BASE_POSTS);
  const posts: TemplatePost[] = shuffled.map((item) => ({
    ...item,
    likes: rng.nextInt(48, 360),
    liked: false,
  }));
  return {
    posts,
    selectedPostId: null,
    refreshing: false,
    refreshCount: 0,
  };
}
