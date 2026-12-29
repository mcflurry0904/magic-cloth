import { deal, editions, pull, throwTo, vote, type Vote } from '../src/cloths/playground/toys/cardsModel';
import {
  bumper,
  defaults,
  integrate,
  posts,
  radius,
  shoot,
  slider,
  STEP,
  toggle,
  turn,
} from '../src/cloths/playground/toys/fidgetModel';

describe('posters', () => {
  const origin = { x: 100, y: 240, t: 50 };
  function drag(x: number, y: number, ms = 350) {
    return pull(origin, { x: 100 + x, y: 240 + y, t: 50 + ms }, 360);
  }

  it('deals all six prints once, loops cleanly and resets counts independently', () => {
    const deck = deal(42);
    expect(deck.order).toEqual([1, 2, 5, 0, 3, 4]);
    expect(new Set(deck.order).size).toBe(editions.length);
    expect(deck.order).not.toEqual(deal(99).order);
    const actions: Vote[] = ['like', 'pass', 'save', 'save', 'like', 'like'];
    const played = actions.reduce(vote, deck);
    expect(played.order[played.cursor % editions.length]).toBe(deck.order[0]);
    expect(played.votes).toEqual({ like: 3, save: 2, pass: 1 });
    expect(deal(42)).toEqual(deck);
  });

  it('returns on taps, holds, downward drags and slow short strokes', () => {
    expect(drag(0, 0, 0).commit).toBe(false);
    expect(drag(0, 0, 900).commit).toBe(false);
    expect(drag(-7, 230).commit).toBe(false);
    expect(drag(45, -8)).toMatchObject({ amount: 0.5, commit: false });
    expect(drag(25, 4, 8).commit).toBe(false);
  });

  it('accepts a quick throw below threshold, with a shorter exit and lateral carry', () => {
    const gesture = drag(52, -4, 49);
    expect(gesture).toMatchObject({ action: 'like', commit: true });
    const fast = throwTo('like', 360, 650, 52, -4, gesture.speed);
    expect(fast.duration).toBeLessThan(throwTo('like', 360, 650, 52, -4, 0).duration);
    expect(fast.x).toBeGreaterThan(360);
    expect(throwTo('pass', 360, 650, -127, 76, 0.3).x).toBeLessThan(-360);
    const up = throwTo('save', 360, 650, 50, -150, 0.9);
    expect(up.y).toBeLessThan(-650);
    expect(up.x).toBeGreaterThan(50);
  });

  it('chooses the dominant axis and saturates the visible stamp', () => {
    expect(drag(-95, -70)).toMatchObject({ action: 'pass', amount: 1, commit: true });
    expect(drag(150, 90)).toMatchObject({ action: 'like', amount: 1, commit: true });
    expect(drag(-135, -160)).toMatchObject({ action: 'save', amount: 1, commit: true });
  });
});

describe('pinball mechanics', () => {
  const h = 60;
  const rails = posts(h);

  it('toggles independent levers and reverses the launch without changing energy', () => {
    const a = shoot(defaults, h);
    const mode = toggle(defaults, 'reverse');
    const b = shoot(mode, h);
    expect(b.x + a.x).toBe(100);
    expect(b.vx).toBe(-a.vx);
    expect(b.vy).toBe(a.vy);
    expect(toggle(mode, 'reverse')).toEqual(defaults);
    expect(shoot(toggle(defaults, 'gravity'), h, false)).toMatchObject({ rolling: false, vx: 0, vy: 0 });
  });

  it('limits drag outside the housing and links slider power to launch speed', () => {
    expect([-200, 16, 80, 144, 220].map((x) => slider(x, 160))).toEqual([0, 0, 50, 100, 100]);
    const low = shoot({ ...defaults, power: slider(0, 160) }, h);
    const high = shoot({ ...defaults, power: slider(200, 160) }, h);
    expect(high.vx).toBeGreaterThan(low.vx);
    expect(high.vy).toBeLessThan(low.vy);
  });

  it('takes the short arc past the dial seam and respects both stops', () => {
    const a = turn(50, Math.PI - 0.1, -Math.PI + 0.1);
    expect(a).toBeCloseTo(52.8);
    expect(turn(a, -Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(50);
    expect(turn(40, 0, -3)).toBe(15);
    expect(turn(60, 0, 3)).toBe(85);
    const low = shoot({ ...defaults, angle: 15 }, h);
    const high = shoot({ ...defaults, angle: 85 }, h);
    expect(Math.abs(high.vy)).toBeGreaterThan(Math.abs(low.vy));
  });

  it('deflects an approaching ball once and dampens a hit when strong bounce is off', () => {
    const incoming = {
      ...shoot(defaults, h),
      x: rails[0].x - radius - bumper - 0.05,
      y: rails[0].y,
      vx: 100,
      vy: 0,
    };
    const hit = integrate(incoming, defaults, h, rails);
    const soft = integrate(incoming, toggle(defaults, 'bounce'), h, rails);
    expect(hit).toMatchObject({ hits: 1, lastHit: 0 });
    expect(hit.vx).toBeLessThan(soft.vx);
    expect(soft.vx).toBeLessThan(0);
    expect(integrate(hit, defaults, h, rails).hits).toBe(1);
    expect(incoming.hits).toBe(0);
  });

  it('reproduces a full run inside the rails, settles and resets', () => {
    const start = shoot(defaults, h);
    let ball = start;
    for (let i = 0; i < 10 / STEP; i++) {
      ball = integrate(ball, defaults, h, rails);
      if (ball.x < radius || ball.x > 100 - radius || ball.y < radius || ball.y > h - radius) {
        throw new Error('Ball escaped at tick ' + i);
      }
    }
    expect(ball).toMatchObject({ hits: 2, rolling: false });
    expect(integrate(ball, defaults, h, rails)).toBe(ball);
    expect(shoot(defaults, h)).toEqual(start);
  });
});
