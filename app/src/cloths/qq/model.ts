import { createSeededRng } from '../../void-kit/seededRng';
import { mockData } from './mockData';
import type { Props, Route } from './types';

export const people = [
  ['山茶罐头', '30岁', '摩羯座', '四川', '有共同好友', '资料卡收到很多赞', '喜欢民谣'],
  ['蓝莓星球', '23岁', '双鱼座', '杭州', '喜欢台球'],
  ['白昼放映室', '26岁', '天秤座', '苏州', '同在读书会', '摄影爱好者'],
  ['春山寄信', '21岁', '巨蟹座', '武汉', '喜欢画画', '有共同好友'],
  ['汽水收藏家', '24岁', '双子座', '西安', '附近的人'],
  ['小鹿冲浪', '25岁', '狮子座', '成都', '手工达人'],
  ['云朵收纳师', '28岁', '白羊座', '厦门', '喜欢露营'],
  ['榛子拿铁', '29岁', '金牛座', '广州', '有共同好友'],
  ['海边散步', '31岁', '射手座', '青岛', '喜欢阅读'],
  ['石榴音符', '22岁', '处女座', '云南', '音乐同好'],
];

export const groups = [
  '手帐交流站',
  '周日画室',
  '日常分享会',
  '夜跑伙伴',
  '夏日茶馆',
  '城市漫游',
  '小小读书会',
  '户外俱乐部',
];
export const menuItems = ['创建群聊', '创建频道', '加好友/群', '扫一扫', '传文件', '收付款'];
export const searchTabs = ['全部', '用户', '群聊', '频道', '空间动态', '小程序', '表情'];
export const stickerSets = [
  [
    '😀',
    '😂',
    '🥳',
    '😘',
    '🐧',
    '😅',
    '🥰',
    '😴',
    '🤩',
    '😜',
    '😆',
    '😋',
    '😭',
    '💩',
    '😡',
    '😎',
    '🤗',
    '🐥',
    '🐼',
    '🍰',
    '🐸',
    '🐱',
    '🫣',
    '🌟',
  ],
  ['🐣', '🐥', '🐤', '🦆', '🐔', '🦉', '🐧', '🦢', '🕊️', '🐦', '🐦‍⬛', '🦜', '🦩', '🦚', '🐓'],
  ['🐱', '😻', '🙀', '😼', '😹', '🐈', '🐈‍⬛', '😽', '😺', '🐾', '😿', '😾', '😸', '😽', '🐅'],
  ['🐶', '🐕', '🦮', '🐩', '🐕‍🦺', '🐺', '🦊', '🐻', '🐼', '🐨', '🐹', '🐰', '🐷', '🐮', '🐵'],
  ['🌸', '🌞', '🍀', '🌈', '🌊', '🌧️', '⛄', '🌜', '🌟', '⚡', '💫', '🌷', '🌻', '🍁', '🌴'],
];
export type Sent = { text: string; sticker: boolean; stickerIndex: number; time: string };
export type Session = {
  sent: Sent[];
  applications: string[];
  query: string;
  submitted: boolean;
  searchTab: number;
  homeTab: number;
  startMinute: number;
};

export function initialSession(seed: number, route: Route): Session {
  const direct = route === 'search';
  return {
    sent: [],
    applications: [],
    query: direct ? '星河小岛' : '',
    submitted: direct,
    searchTab: 0,
    homeTab: route === 'contacts' ? 2 : 0,
    startMinute: createSeededRng(seed).nextInt(49, 55),
  };
}

export function session(values: Props['shared']): Session {
  return values as Session;
}

export function send(s: Session, content: string, sticker = false, stickerIndex = 0): Session {
  const text = content.trim();
  if (!text) return s;
  const minutes = 20 * 60 + s.startMinute + s.sent.length;
  const time = [Math.floor(minutes / 60) % 24, minutes % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
  return { ...s, sent: [...s.sent, { text, sticker, stickerIndex, time }] };
}

export function latest(s: Session) {
  const item = s.sent.at(-1);
  return item
    ? {
        ...mockData.messages[0],
        preview: item.sticker ? '[动画表情]' : item.text,
        time_label: item.time,
      }
    : mockData.messages[0];
}

export function toggleApplication(s: Session, id: string) {
  return {
    applications: s.applications.includes(id)
      ? s.applications.filter((key) => key !== id)
      : [...s.applications, id],
  };
}

export function openSearch(p: Props, tab = 0) {
  p.update({ query: '', submitted: false, searchTab: tab });
  p.navigate('search');
}
