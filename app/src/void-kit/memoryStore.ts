/**
 * Pure in-memory reactive store with deterministic seed reset and step counting.
 */

import { useEffect, useState } from 'react';

export type StoreListener<T> = (state: T) => void;

export interface MemoryStore<T> {
  getState(): T;
  setState(updater: T | ((prev: T) => T)): void;
  subscribe(listener: StoreListener<T>): () => void;
  getSeed(): number;
  getStepCount(): number;
  recordStep(): number;
  reset(newSeed?: number): T;
}

export function createMemoryStore<T>(
  initializer: (seed: number) => T,
  initialSeed = 42
): MemoryStore<T> {
  let currentSeed = initialSeed;
  let stepCount = 0;
  let state = initializer(currentSeed);
  const listeners = new Set<StoreListener<T>>();

  const notify = (): void => {
    listeners.forEach((listener) => listener(state));
  };

  const getState = (): T => state;

  const setState = (updater: T | ((prev: T) => T)): void => {
    state = typeof updater === 'function' ? (updater as (prev: T) => T)(state) : updater;
    notify();
  };

  const subscribe = (listener: StoreListener<T>): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const getSeed = (): number => currentSeed;

  const getStepCount = (): number => stepCount;

  const recordStep = (): number => {
    stepCount += 1;
    return stepCount;
  };

  const reset = (newSeed?: number): T => {
    if (typeof newSeed === 'number' && Number.isFinite(newSeed)) {
      currentSeed = Math.floor(newSeed);
    }
    stepCount = 0;
    state = initializer(currentSeed);
    notify();
    return state;
  };

  return {
    getState,
    setState,
    subscribe,
    getSeed,
    getStepCount,
    recordStep,
    reset,
  };
}

export function useMemoryStore<T>(store: MemoryStore<T>): T {
  const [snapshot, setSnapshot] = useState<T>(() => store.getState());

  useEffect(() => {
    setSnapshot(store.getState());
    return store.subscribe(setSnapshot);
  }, [store]);

  return snapshot;
}
