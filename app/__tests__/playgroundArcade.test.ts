import {
  cols,
  distance,
  freshPads,
  keys,
  padAt,
  pressPad,
  sweep,
} from '../src/cloths/playground/toys/padsModel';
import {
  comboTicks,
  freshRound,
  hit,
  multiplier,
  roundTicks,
  sockets,
  tick,
  type Arcade,
  type Target,
} from '../src/cloths/playground/toys/whackModel';

describe('physical pads', () => {
  it('replays the seeded nine-light patch on reset', () => {
    const start = freshPads(42);
    expect(start.lights).toHaveLength(9);
    expect(start).toEqual(freshPads(42));
    expect(start).not.toEqual(freshPads(43));
    expect(pressPad(start, 0).lights).not.toContain(0);
    expect(pressPad(pressPad(start, 0), 0).lights).toContain(0);
    expect(start).toEqual(freshPads(42));
  });

  it('rejects out-of-bounds gestures and releases past the bottom edge', () => {
    const key = (x: number, y: number) => padAt(x, y, 350, 480);
    expect(key(0, 0)).toBe(0);
    expect(key(349, 479)).toBe(29);
    expect(key(350, 380)).toBe(-1);
    expect(key(-5, 380)).toBe(-1);
    expect(key(300, 480)).toBe(-1);
    expect(sweep(18, -1)).toEqual([]);
    const s = freshPads(42);
    expect(pressPad(s, -1)).toBe(s);
  });

  it('interpolates fast sweeps, long holds and diagonal waves', () => {
    expect(sweep(-1, 0)).toEqual([0]);
    expect(sweep(3, 3)).toEqual([]);
    expect(sweep(10, 14)).toEqual([11, 12, 13, 14]);
    expect(sweep(24, 0)).toEqual([18, 12, 6, 0]);
    expect(distance(0, cols * 4 + 3)).toBe(5);
    for (const a of keys) {
      for (const b of keys) {
        const path = sweep(a, b);
        if (a !== b) expect(path.at(-1)).toBe(b);
        expect(path.every((i) => keys.includes(i))).toBe(true);
      }
    }
  });

  it('separates momentary hits from sustained or sequenced notes', () => {
    const pulse = pressPad(freshPads(42, '瞬亮'), 12);
    expect(pulse).toMatchObject({ lights: [], strikes: 1 });
    const scan = sweep(4, 0).reduce(pressPad, freshPads(42, '扫频'));
    expect(scan.strikes).toBe(4);
    expect(scan.lights).toEqual(expect.arrayContaining([1, 2, 3]));
    expect(scan.lights).not.toContain(0);
  });

  it('pops each bubble exactly once before earning a round', () => {
    const start = freshPads(42, '泡泡');
    const half = keys.slice(0, 15).reduce(pressPad, start);
    expect(pressPad(half, 12)).toBe(half);
    const done = keys.reduce(pressPad, half);
    expect(done).toMatchObject({ lights: [], strikes: 30, rounds: 1 });
    expect(pressPad(done, 18)).toBe(done);
    expect(start.lights).toHaveLength(30);
  });
});

function index(s: Arcade, kind: Target) {
  const slot = sockets.find((i) => s.field[i] === kind);
  if (slot === undefined) throw new Error('Missing ' + kind);
  return slot;
}

function run(s: Arcade, ticks: number) {
  for (let i = 0; i < ticks; i++) s = tick(s);
  return s;
}

describe('chase arcade', () => {
  it('forks a repeatable field sequence for each rematch and keeps round zero intact', () => {
    const start = freshRound(42);
    const rematch = freshRound(42, 250, 1);
    expect(rematch).toMatchObject({ round: 1, best: 250, points: 0, wave: 0, left: roundTicks });
    expect(rematch.field).not.toEqual(start.field);
    expect(rematch.field).not.toEqual(freshRound(42, 250, 2).field);
    const play = (s: Arcade) => run(hit(s, index(s, 'mint')), 24);
    expect(play(rematch)).toEqual(play(freshRound(42, 250, 1)));
    expect(play(rematch).field).not.toEqual(play(start).field);
    expect(freshRound(42, 0, 0)).toEqual(start);
  });

  it('waits for a positive hit, then replaces the field deterministically', () => {
    const initial = freshRound(42);
    expect(run(initial, 1000)).toBe(initial);
    expect(hit(initial, -1)).toBe(initial);
    expect(initial.field).toEqual({ 0: 'mint', 5: 'gold', 8: 'trap', 11: 'bolt' });
    const scored = hit(initial, 5);
    expect(scored).toMatchObject({ points: 30, best: 30, combo: 1, active: true, wave: 1 });
    expect(scored.field[5]).toBeUndefined();
    expect(scored).toEqual(hit(freshRound(42), 5));
    expect(initial.field).not.toEqual(freshRound(43).field);
    expect(run(scored, 24).wave).toBe(2);
  });

  it('removes gold during a charge and awards a double tap once', () => {
    const armed = hit(freshRound(42), 11);
    expect(armed).toMatchObject({ armed: true, points: 0, wave: 0 });
    expect(run(armed, 11).field[5]).toBe('gold');
    const expired = run(armed, 12);
    expect(expired.field[5]).toBeUndefined();
    const second = hit(expired, 11);
    expect(second).toMatchObject({ armed: false, points: 25, combo: 1, wave: 1 });
    expect(hit(second, 11).points).toBe(25);
    expect(run(armed, 24).armed).toBe(false);
  });

  it('breaks the combo on idle, empty or trap hits without losing the record', () => {
    const s = hit(freshRound(42), 5);
    expect(run(s, comboTicks - 1).combo).toBe(1);
    expect(run(s, comboTicks).combo).toBe(0);
    expect(hit(s, 5)).toMatchObject({ points: 30, best: 30, combo: 0 });
    const trap = index(s, 'trap');
    expect(hit(s, trap)).toMatchObject({ points: 15, best: 30, combo: 0, response: { miss: true } });
    expect(hit(hit(hit(s, trap), trap), trap).points).toBe(0);
  });

  it('applies capped streak multipliers and stops accepting hits at the deadline', () => {
    let s = freshRound(42);
    for (let i = 0; i < 3; i++) s = hit(s, index(s, 'mint'));
    expect(s).toMatchObject({ combo: 3, points: 40, best: 40 });
    expect(multiplier(30)).toBe(5);
    const over = run(s, roundTicks);
    expect(over).toMatchObject({ active: false, left: 0, combo: 0 });
    expect(hit(over, index(over, 'mint'))).toBe(over);
    expect(freshRound(42, over.best)).toMatchObject({ points: 0, best: 40 });
    expect(freshRound(42).best).toBe(0);
  });
});
