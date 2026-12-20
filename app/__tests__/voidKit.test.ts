import { createCancelableDelay, fakeDelay } from '../src/void-kit/fakeDelay';
import { createMemoryStore } from '../src/void-kit/memoryStore';
import { createSeededRng } from '../src/void-kit/seededRng';

describe('void-kit', () => {
  it('seededRng produces 100% reproducible sequences for the same seed', () => {
    const a = createSeededRng(2026);
    const b = createSeededRng(2026);
    const c = createSeededRng(9999);

    const seqA = Array.from({ length: 8 }, () => a.nextInt(1, 1000));
    const seqB = Array.from({ length: 8 }, () => b.nextInt(1, 1000));
    const seqC = Array.from({ length: 8 }, () => c.nextInt(1, 1000));

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    expect(a.shuffle([1, 2, 3, 4, 5])).toEqual(b.shuffle([1, 2, 3, 4, 5]));
  });

  it('memoryStore supports mutation and deterministic one-click reset', () => {
    const store = createMemoryStore((seed) => ({
      count: seed,
      tag: `seed-${seed}`,
    }), 42);

    expect(store.getState()).toEqual({ count: 42, tag: 'seed-42' });

    const seen: number[] = [];
    const unsubscribe = store.subscribe((next) => seen.push(next.count));

    store.setState((prev) => ({ ...prev, count: prev.count + 10 }));
    store.recordStep();
    store.recordStep();
    expect(store.getState().count).toBe(52);
    expect(store.getStepCount()).toBe(2);

    store.reset(42);
    expect(store.getState()).toEqual({ count: 42, tag: 'seed-42' });
    expect(store.getStepCount()).toBe(0);
    expect(seen).toEqual([52, 42]);

    unsubscribe();
  });

  it('fakeDelay resolves and cancelable delay aborts cleanly', async () => {
    await expect(fakeDelay(5)).resolves.toBeUndefined();

    const handle = createCancelableDelay(500);
    handle.cancel();
    await expect(handle.promise).resolves.toBe(false);
  });
});
