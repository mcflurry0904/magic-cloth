import type { Theme } from './theme';

export const toys = ['canvas', 'pads', 'whack', 'cards', 'grid2048', 'fidget', 'bloom'] as const;
export type Toy = (typeof toys)[number];
export type Route = Toy | 'hub';
export const routes: Route[] = ['hub', ...toys];

export interface ToyProps {
  seed: number;
  paused?: boolean;
  theme: Theme;
  width: number;
  height: number;
}

export const legend = {
  hub: ['玩具盒', '大厅', 'Toybox', '轻点玩具，马上开玩'],
  canvas: ['流光画坊', '画笔', 'Ribbon', '拖出丝带，长按蓄墨'],
  pads: ['节拍灯阵', '灯阵', 'Pulse', '点亮琴键，也可以扫过一排'],
  whack: ['追光街机', '追光', 'Flash', '追击亮块，避开红叉'],
  cards: ['海报滑场', '卡牌', 'Posters', '左右甩出，上滑珍藏'],
  grid2048: ['数字熔炉', '合并', 'Fusion', '四向滑动，合并相同数字'],
  fidget: ['机关盒子', '机关', 'Switch', '拨一拨，转一转，试试弹射'],
  bloom: ['花火镜', '花火', 'Bloom', '指尖画弧，转出一朵花火'],
} satisfies Record<Route, string[]>;

export const resolveRoute = (value?: string): Route => routes.find((route) => route === value) ?? 'hub';
