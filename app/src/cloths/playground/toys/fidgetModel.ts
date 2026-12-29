import { clamp } from '../engine/motion';

// Lengths are in units of 1/100 of the playfield width. Fixed-step integration
// keeps the restitution and hit counter independent of display refresh rate.
export const STEP = 1 / 120;
export const radius = 3.5;
export const bumper = 7;
export type Switch = 'bounce' | 'gravity' | 'reverse';
export const defaults = { bounce: true, gravity: true, reverse: false, power: 63, angle: 49 };
export type Settings = typeof defaults;

export function toggle(s: Settings, key: Switch): Settings {
  return { ...s, [key]: !s[key] };
}

export function slider(x: number, lane: number) {
  return Math.round(100 * clamp((x - 16) / Math.max(1, lane - 32)));
}

export function turn(initial: number, prev: number, next: number) {
  const d = next - prev;
  const arc = Math.atan2(Math.sin(d), Math.cos(d));
  return clamp(initial + arc * 14, 15, 85);
}

export function posts(height: number) {
  return [
    { x: 29, y: height * 0.34 },
    { x: 53, y: height * 0.68 },
    { x: 78, y: height * 0.32 },
  ];
}

export function shoot(s: Settings, height: number, armed = true) {
  const speed = 72 + s.power * 1.32;
  const rad = (s.angle * Math.PI) / 180;
  return {
    x: s.reverse ? 91 : 9,
    y: height - radius,
    vx: armed ? (s.reverse ? -1 : 1) * speed * Math.cos(rad) : 0,
    vy: armed ? -speed * Math.sin(rad) : 0,
    age: 0,
    hits: 0,
    lastHit: -1,
    timeHit: -1,
    rolling: armed,
  };
}

export type Ball = ReturnType<typeof shoot>;

export function integrate(
  ball: Ball,
  s: Settings,
  height: number,
  obstacles: ReturnType<typeof posts>,
): Ball {
  if (!ball.rolling) return ball;
  const age = ball.age + STEP;
  const restitution = s.bounce ? 0.9 : 0.54;
  const drag = s.gravity ? 0.998 : 0.996;
  let vx = ball.vx * drag;
  let vy = ball.vy * drag + (s.gravity ? 227 * STEP : 0);
  let x = ball.x + vx * STEP;
  let y = ball.y + vy * STEP;
  let { hits, lastHit, timeHit } = ball;

  if (x < radius || x > 100 - radius) {
    x = clamp(x, radius, 100 - radius);
    vx *= -restitution;
  }
  if (y < radius || y > height - radius) {
    y = clamp(y, radius, height - radius);
    vy *= -restitution;
    if (Math.abs(vy) < 5 && y === height - radius) {
      vy = 0;
      vx *= 0.965;
    }
  }
  for (const [i, p] of obstacles.entries()) {
    const dx = x - p.x,
      dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d >= radius + bumper) continue;
    const nx = d ? dx / d : 0,
      ny = d ? dy / d : -1;
    x = p.x + nx * (radius + bumper);
    y = p.y + ny * (radius + bumper);
    const normalSpeed = vx * nx + vy * ny;
    if (normalSpeed >= 0) continue;
    const impulse = -(1 + restitution) * normalSpeed;
    vx += impulse * nx;
    vy += impulse * ny;
    if (normalSpeed < -6) {
      hits++;
      lastHit = i;
      timeHit = age;
    }
  }
  const rolling = age < 9 && (Math.hypot(vx, vy) > 1.5 || (s.gravity && y < height - radius));
  return { x, y, vx, vy, age, hits, lastHit, timeHit, rolling };
}
