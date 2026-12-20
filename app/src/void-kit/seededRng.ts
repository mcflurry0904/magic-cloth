/**
 * Deterministic Mulberry32 PRNG for 100% reproducible cloth state and feeds.
 */

export interface SeededRng {
  readonly seed: number;
  next(): number;
  nextInt(min: number, max: number): number;
  nextBool(probability?: number): boolean;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  fork(salt?: number): SeededRng;
}

export function createSeededRng(seed: number): SeededRng {
  let state = (seed | 0) >>> 0;
  if (state === 0) {
    state = 0x6d2b79f5;
  }

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const nextInt = (min: number, max: number): number => {
    if (max <= min) {
      return min;
    }
    return min + Math.floor(next() * (max - min + 1));
  };

  const nextBool = (probability = 0.5): boolean => next() < probability;

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array');
    }
    return items[nextInt(0, items.length - 1)];
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = nextInt(0, i);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const fork = (salt = 1013904223): SeededRng =>
    createSeededRng((state ^ Math.imul(salt | 0, 2654435761)) >>> 0);

  return {
    seed,
    next,
    nextInt,
    nextBool,
    pick,
    shuffle,
    fork,
  };
}
