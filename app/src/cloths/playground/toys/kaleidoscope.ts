import { createSeededRng } from '../../../void-kit/seededRng';
import { clamp, type Sample } from '../engine/motion';

export interface Petal {
  angle: number;
  radius: number;
  color: number;
  form: number;
}
export function opening(seed: number): Petal[] {
  const rng = createSeededRng(seed).fork(517);
  const shift = rng.nextInt(0, 5);
  return [1, 0.77, 0.58, 0.37].map((radius, i) => ({
    angle: rng.nextInt(-12, 12) + i * 17,
    radius,
    form: [1, 0, 2, 0][i],
    color: (i + shift) % 6,
  }));
}

// Map a point relative to the hub into one spoke. Passing through ±180° must not reverse a flick.
export function polar(p: Sample, extent: number, last?: Petal, rotation = 0) {
  const raw = (Math.atan2(p.x, -p.y) * 180) / Math.PI - rotation;
  const angle = last ? raw + 360 * Math.round((last.angle - raw) / 360) : raw;
  return { angle, radius: clamp(Math.hypot(p.x, p.y) / Math.max(1, extent), 0.18, 1.04) };
}

export function imprint(rings: Petal[], petal: Petal) {
  const last = rings.at(-1);
  if (last && Math.abs(last.radius - petal.radius) < 0.08 && Math.abs(last.angle - petal.angle) < 7) {
    return [...rings.slice(0, -1), petal];
  }
  return [...rings.slice(-5), petal];
}

export function momentum(before: Petal, next: Petal, ms: number) {
  return clamp((next.angle - before.angle) / Math.max(12, ms), -1.4, 1.4) * 150;
}

// Travel a whole number of spokes from the captured orientation.
export function settle(spin: number, count: number) {
  const pitch = 360 / count;
  const steps = clamp(Math.round(Math.abs(spin) / pitch), 1, count / 2);
  return (spin < 0 ? -1 : 1) * steps * pitch;
}
