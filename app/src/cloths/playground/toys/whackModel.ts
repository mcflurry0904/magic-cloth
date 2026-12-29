import { createSeededRng } from '../../../void-kit/seededRng';

export type Target = 'mint' | 'gold' | 'bolt' | 'trap';
export const sockets = Array.from({ length: 12 }, (_, i) => i);
export const ticksPerSecond = 10;
export const roundTicks = 30 * ticksPerSecond;
export const comboTicks = 18;
export interface Arcade {
  seed: number;
  round: number;
  wave: number;
  age: number;
  active: boolean;
  left: number;
  points: number;
  best: number;
  combo: number;
  fuse: number;
  armed: boolean;
  field: Partial<Record<number, Target>>;
  response: { serial: number; index: number; text: string; miss: boolean } | null;
}

function spawn(seed: number, wave: number, avoid = -1): Arcade['field'] {
  const rng = createSeededRng(seed).fork(241 + wave);
  const [mint, gold, bolt, trap] = rng.shuffle(sockets.filter((i) => i !== avoid));
  const field: Arcade['field'] = { [mint]: 'mint', [bolt]: 'bolt', [trap]: 'trap' };
  if (wave % 3 !== 1) field[gold] = 'gold';
  return field;
}

export function freshRound(seed: number, best = 0, round = 0): Arcade {
  // Keep the original opening field on reset. Rematches fork from the cartridge seed.
  const roundSeed = round === 0 ? seed : createSeededRng(seed).fork(round).seed;
  return {
    seed: roundSeed,
    round,
    wave: 0,
    age: 0,
    active: false,
    left: roundTicks,
    points: 0,
    best,
    combo: 0,
    fuse: 0,
    armed: false,
    field: spawn(roundSeed, 0),
    response: null,
  };
}

function advance(s: Arcade, avoid?: number): Arcade {
  const wave = s.wave + 1;
  return { ...s, wave, age: 0, armed: false, field: spawn(s.seed, wave, avoid) };
}

export function tick(s: Arcade): Arcade {
  if (!s.active) return s;
  const left = s.left - 1;
  if (left <= 0) return { ...s, active: false, left: 0, fuse: 0, combo: 0, armed: false };
  const fuse = Math.max(0, s.fuse - 1);
  const age = s.age + 1;
  const next = { ...s, age, left, fuse, combo: fuse ? s.combo : 0 };
  if (age >= 24 - Math.floor((roundTicks - left) / 30)) return advance(next);
  if (age === 12) {
    const field = { ...s.field };
    for (const index of sockets) if (field[index] === 'gold') delete field[index];
    return { ...next, field };
  }
  return next;
}

export const multiplier = (combo: number) => Math.min(5, 1 + Math.floor(combo / 3));

export function hit(s: Arcade, index: number): Arcade {
  if (s.left <= 0 || !sockets.includes(index)) return s;
  const target = s.field[index];
  const serial = (s.response?.serial ?? 0) + 1;
  if (!target || target === 'trap') {
    const lost = target === 'trap' ? 15 : 0;
    return {
      ...s,
      points: Math.max(0, s.points - lost),
      fuse: 0,
      combo: 0,
      armed: false,
      response: { serial, index, text: lost ? '−15' : 'MISS', miss: true },
    };
  }
  if (target === 'bolt' && !s.armed) {
    return { ...s, active: true, armed: true, response: { serial, index, text: '再点！', miss: false } };
  }
  const combo = s.combo + 1;
  const gain = (target === 'gold' ? 30 : target === 'bolt' ? 25 : 10) * multiplier(combo);
  const points = s.points + gain;
  return advance(
    {
      ...s,
      active: true,
      combo,
      points,
      best: Math.max(points, s.best),
      fuse: comboTicks,
      response: { serial, index, text: '+' + gain, miss: false },
    },
    index,
  );
}
