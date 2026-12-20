import { createSeededRng } from '../../void-kit/seededRng';
import type { ClothComment, ClothMessage, ClothPost, ClothProfile, ClothState } from './types';

const SEED_POSTS: Omit<ClothPost, 'liked'>[] = [
  {
    "id": "post-1",
    "title": "老厂房改造的日光书店",
    "excerpt": "红砖墙、铁框窗和一整面落地书架，午后三点阳光会斜穿过阅读区，安静得像被时间按下暂停键。",
    "body": "这间书店由旧纺织厂房改造，保留了原有的桁架结构与水泥地面，只在靠窗一侧加了一排浅木色长桌。最推荐的位置是二层转角，下午三点到四点之间，日光会刚好落在书页上。店内的手冲吧台只提供两种豆子，座位不多，建议工作日前往。",
    "author": "林微光",
    "avatarColor": "#FB7185",
    "coverColor": "#FFE4E6",
    "tag": "城市漫步",
    "likes": 128,
    "commentsCount": 128
  },
  {
    "id": "post-2",
    "title": "极简桌面改造：三件好物提升效率",
    "excerpt": "收起多余线材，把屏幕抬高到视线水平，再留出一块空白区域，桌面立刻清爽一半。",
    "body": "改造思路只有三步：第一步做减法，把不常用的杂物全部移出视线；第二步调整高度，让屏幕顶部与视线齐平，减少低头；第三步是分区，左侧放笔记本与笔，右侧只留水杯。三件核心物品分别是可调高度的支架、桌面理线槽和一块素色桌垫，预算控制在三百以内即可完成。",
    "author": "陈墨",
    "avatarColor": "#60A5FA",
    "coverColor": "#DBEAFE",
    "tag": "数码桌面",
    "likes": 256,
    "commentsCount": 256
  },
  {
    "id": "post-3",
    "title": "雨后滨江骑行色卡与穿搭灵感",
    "excerpt": "雨停后的滨江步道颜色特别干净，灰蓝的天空、湿润的柏油路和一件雾粉色外套刚刚好。",
    "body": "这条路线全长约十二公里，沿途有三处缓坡和两段林荫道。雨后的空气通透，适合用低饱和的配色记录画面：主色是灰蓝与水泥灰，点缀色可以是雾粉或者浅柠黄。穿搭建议选防风外套加薄内搭，鞋底要防滑，随身带一块小毛巾擦坐垫。",
    "author": "南枝",
    "avatarColor": "#34D399",
    "coverColor": "#D1FAE5",
    "tag": "户外摄影",
    "likes": 89,
    "commentsCount": 89
  },
  {
    "id": "post-4",
    "title": "周末轻徒步路线与便携装备清单",
    "excerpt": "全程六公里，爬升不到两百米，适合半日往返。清单精简到七件，背起来几乎没有负担。",
    "body": "路线从山脚停车场出发，沿石阶上行约四十分钟到达观景平台，再沿土路缓降返回。装备清单包括：轻量双肩包、一点五升水、防风薄外套、遮阳帽、能量棒、便携雨衣和小型急救包。建议早上八点前出发，中午前下山，避开午后日晒。",
    "author": "山风",
    "avatarColor": "#FBBF24",
    "coverColor": "#FEF3C7",
    "tag": "城市户外",
    "likes": 194,
    "commentsCount": 194
  }
];

const SEED_COMMENTS: ClothComment[] = [
  {
    "id": "c-1",
    "author": "山风",
    "content": "二层转角那个位置我也坐过，下午的光真的很好看。",
    "timeLabel": "5分钟前",
    "likes": 8
  },
  {
    "id": "c-2",
    "author": "小满",
    "content": "请问周末人多吗？想带相机过去拍点照片。",
    "timeLabel": "18分钟前",
    "likes": 5
  },
  {
    "id": "c-3",
    "author": "陈墨",
    "content": "补充一句，吧台旁边有一排插座，带电脑久坐也很方便。",
    "timeLabel": "1小时前",
    "likes": 12
  }
];

const SEED_MESSAGES: ClothMessage[] = [
  {
    "id": "m-1",
    "sender": "互动通知",
    "avatarColor": "#FF2D55",
    "preview": "山风赞了你的笔记《日光书店》，还有 2 条新互动",
    "timeLabel": "2分钟前",
    "unread": 3
  },
  {
    "id": "m-2",
    "sender": "新增关注",
    "avatarColor": "#F472B6",
    "preview": "小满关注了你",
    "timeLabel": "25分钟前",
    "unread": 1
  },
  {
    "id": "m-3",
    "sender": "陈墨",
    "avatarColor": "#3B82F6",
    "preview": "上次聊到的桌面支架清单我整理好啦，回头发你",
    "timeLabel": "2小时前",
    "unread": 0
  },
  {
    "id": "m-4",
    "sender": "南枝",
    "avatarColor": "#10B981",
    "preview": "周六早上一起去滨江拍日出吗？我带了备用电池",
    "timeLabel": "昨天",
    "unread": 0
  }
];

const SEED_PROFILE: ClothProfile = {
  "nickname": "魔法观察员",
  "handle": "@magic_observer",
  "bio": "记录城市里的光、桌面和路上的风景。每周更新两篇图文笔记，欢迎一起交换灵感。",
  "following": 48,
  "followers": 1260,
  "totalLikes": 5420
};

export function createInitialClothState(seed: number): ClothState {
  const rng = createSeededRng(seed);
  const shuffled = rng.shuffle(SEED_POSTS);
  const posts: ClothPost[] = shuffled.map((item) => ({
    ...item,
    likes: Math.max(1, item.likes + rng.nextInt(-12, 24)),
    liked: false,
  }));
  return {
    activeTab: 'feed',
    selectedPostId: null,
    refreshing: false,
    refreshCount: 0,
    posts,
    comments: SEED_COMMENTS.map((c) => ({ ...c })),
    messages: SEED_MESSAGES.map((m) => ({ ...m })),
    profile: { ...SEED_PROFILE },
  };
}
