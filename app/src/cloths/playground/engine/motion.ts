import { createSeededRng } from '../../../void-kit/seededRng';

export interface Sample {
  x: number;
  y: number;
  t: number;
}
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(v, hi));
export const spring = { stiffness: 245, damping: 18, mass: 0.85, useNativeDriver: true };

export function gesture(a: Sample, b: Sample) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const ms = Math.max(0, Math.round(b.t - a.t));
  const direction = '→↘↓↙←↖↑↗'[(Math.round((Math.atan2(dy, dx) * 4) / Math.PI) + 8) % 8];
  const label = distance > 16 ? 'SWIPE ' + direction : ms >= 360 ? 'HOLD ' + ms + 'ms' : 'TAP';
  return { dx, dy, distance, ms, direction, speed: distance / Math.max(1, ms), label };
}

export function streak(last: number, time: number, count: number, windowMs = 700) {
  return time >= last && time - last <= windowMs ? count + 1 : 1;
}

export function sparks(seed: number, serial: number, count: number) {
  const rng = createSeededRng(seed).fork(serial);
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + rng.next() * 0.65) * Math.PI * 2) / count;
    const r = rng.nextInt(36, 94);
    return {
      dx: Math.cos(angle) * r,
      dy: Math.sin(angle) * r,
      size: rng.nextInt(5, 11),
      spin: rng.nextInt(-180, 180),
    };
  });
}
