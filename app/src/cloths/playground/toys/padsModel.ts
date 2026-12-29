import { createSeededRng } from '../../../void-kit/seededRng';

export const padModes = ['锁灯', '瞬亮', '扫频', '泡泡'] as const;
export type PadMode = (typeof padModes)[number];
export const cols = 5;
export const rows = 6;
export const keys = Array.from({ length: cols * rows }, (_, i) => i);

export type PadState = {
  mode: PadMode;
  lights: number[];
  strikes: number;
  rounds: number;
};

export function freshPads(seed: number, mode: PadMode = '锁灯'): PadState {
  const lights =
    mode === '泡泡'
      ? [...keys]
      : mode === '瞬亮'
        ? []
        : createSeededRng(seed).fork(17).shuffle(keys).slice(0, 9);
  return { mode, lights, strikes: 0, rounds: 0 };
}

export function pressPad(s: PadState, index: number): PadState {
  if (!keys.includes(index)) return s;
  const lit = s.lights.includes(index);
  if (s.mode === '泡泡' && !lit) return s;
  const lights = s.mode === '瞬亮' ? [] : lit ? s.lights.filter((i) => i !== index) : [...s.lights, index];
  return {
    mode: s.mode,
    lights,
    strikes: s.strikes + 1,
    rounds: s.rounds + (s.mode === '泡泡' && !lights.length ? 1 : 0),
  };
}

export function padAt(x: number, y: number, w: number, h: number) {
  if (!(x >= 0 && x < w && y >= 0 && y < h)) return -1;
  return Math.floor((x * cols) / w) + cols * Math.floor((y * rows) / h);
}

export function distance(a: number, b: number) {
  return Math.hypot((a % cols) - (b % cols), Math.floor(a / cols) - Math.floor(b / cols));
}

// A quick swipe can cross several keys between Android move events.
export function sweep(from: number, to: number): number[] {
  if (!keys.includes(to)) return [];
  if (!keys.includes(from)) return [to];
  const dx = (to % cols) - (from % cols);
  const dy = Math.floor(to / cols) - Math.floor(from / cols);
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from(
    { length: n },
    (_, i) => from + Math.round((dx * (i + 1)) / n) + cols * Math.round((dy * (i + 1)) / n),
  );
}
