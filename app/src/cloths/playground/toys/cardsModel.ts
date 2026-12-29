import { createSeededRng } from '../../../void-kit/seededRng';
import { clamp, gesture, type Sample } from '../engine/motion';

export const editions = [
  ['Wave', '海浪假日', 'blue'],
  ['Bloom', '太阳花园', 'orange'],
  ['Loop', '拱门漫游', 'yellow'],
  ['Float', '飞碟来信', 'pink'],
  ['Orbit', '环游星系', 'dark'],
  ['Bounce', '弹力楼梯', 'mint'],
] as const;

export type Vote = 'pass' | 'save' | 'like';

export function deal(seed: number) {
  return {
    order: createSeededRng(seed)
      .fork(51)
      .shuffle(editions.map((_, i) => i)),
    cursor: 0,
    votes: { pass: 0, save: 0, like: 0 },
  };
}

export type Deck = ReturnType<typeof deal>;

export function vote(deck: Deck, action: Vote): Deck {
  return {
    ...deck,
    cursor: deck.cursor + 1,
    votes: { ...deck.votes, [action]: deck.votes[action] + 1 },
  };
}

export function pull(a: Sample, b: Sample, width: number) {
  const { dx, dy, ms } = gesture(a, b);
  const vertical = Math.abs(dy) > Math.abs(dx);
  const action: Vote = vertical ? 'save' : dx < 0 ? 'pass' : 'like';
  const reach = vertical ? Math.max(0, -dy) : Math.abs(dx);
  const speed = reach / Math.max(1, ms);
  const threshold = width * 0.25;
  return {
    dx,
    dy: dy < 0 ? dy : dy * 0.55,
    action,
    speed,
    amount: clamp(reach / threshold),
    commit: reach >= threshold || (reach >= width * 0.105 && speed >= 0.85),
  };
}

export function throwTo(action: Vote, width: number, height: number, dx: number, dy: number, speed: number) {
  const vertical = action === 'save';
  return {
    x: vertical ? dx * 1.3 : width * (action === 'pass' ? -1.7 : 1.7),
    y: vertical ? -1.6 * height : dy * 1.4 - height * 0.08,
    duration: 300 - 65 * clamp(speed, 0, 1.8),
  };
}
