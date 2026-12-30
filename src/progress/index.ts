import { useStore } from 'zustand';
import { createProgress, SAVE_KEY } from './store';
import type { Progress } from './saved';

/** Reading `localStorage` can itself throw when the browser blocks it. */
function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const progress = createProgress(browserStorage());

// The tests of the rules load this without a browser.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === SAVE_KEY) progress.follow(event.newValue);
  });
}

/** Part of the progress, kept up to date: `useProgress((p) => p.kroner)`. */
export function useProgress<T>(select: (progress: Progress) => T): T {
  return useStore(progress.store, select);
}

export { FIRST_TANK, PAY, START_KRONER, TANK } from './pay';
export { fuelIn, newProgress, readProgress } from './saved';
export type { Price, Progress, Vehicle } from './saved';
export type { Payment, ProgressStore, Purchase } from './store';
