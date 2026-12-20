/**
 * Local artificial delay utilities to simulate realistic network loading without I/O.
 */

import type { SeededRng } from './seededRng';

export function fakeDelay(
  baseMs: number,
  rng?: SeededRng,
  jitterRatio = 0
): Promise<void> {
  const safeBase = Math.max(0, baseMs);
  let actualMs = safeBase;
  if (rng && jitterRatio > 0 && safeBase > 0) {
    const delta = (rng.next() * 2 - 1) * jitterRatio * safeBase;
    actualMs = Math.max(0, Math.round(safeBase + delta));
  }
  return new Promise((resolve) => {
    setTimeout(resolve, actualMs);
  });
}

export interface CancelableDelay {
  promise: Promise<boolean>;
  cancel: () => void;
}

export function createCancelableDelay(ms: number): CancelableDelay {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let resolveFn: ((completed: boolean) => void) | null = null;

  const promise = new Promise<boolean>((resolve) => {
    resolveFn = resolve;
    timer = setTimeout(() => {
      timer = null;
      resolve(true);
    }, Math.max(0, ms));
  });

  const cancel = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
      if (resolveFn) {
        resolveFn(false);
      }
    }
  };

  return { promise, cancel };
}
