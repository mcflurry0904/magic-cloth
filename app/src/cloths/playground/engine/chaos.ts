import { createSeededRng } from '../../../void-kit/seededRng';
import type { PopupRule } from '../../../void-kit/PopupOverlay';

export function interruptions(seed: number, enabled: boolean): PopupRule[] {
  if (!enabled) return [];
  const rng = createSeededRng(seed).fork(73);
  const items = rng.shuffle([
    ['弹簧打了个嗝', '刚才那一下，震醒了住在底板下的小怪兽。', '轻轻盖好'],
    ['有颗糖卡住了', '一颗柠檬糖滚进了齿轮。借你的手点一下！', '弹走它'],
    ['申请休息一秒', '按键们想集体伸个懒腰。', '继续玩'],
  ]);
  let step = 0;
  return items.map(([title, subtitle, ctaText], i) => ({
    id: 'mischief-' + i,
    kind: 'update',
    badgeText: '捣蛋时间',
    title,
    subtitle,
    ctaText,
    accentColor: '#653BB1',
    trigger: { type: 'steps', afterSteps: (step += rng.nextInt(3, 6)) },
  }));
}
