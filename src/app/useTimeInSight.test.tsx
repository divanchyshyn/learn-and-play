import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dateOf, progress } from '../progress';
import { useTimeInSight } from './useTimeInSight';

const seconds = (): number => progress.store.getState().days[dateOf(new Date())]?.seconds ?? 0;
const pass = (time: number) => act(() => vi.advanceTimersByTime(time * 1000));
const look = (state: DocumentVisibilityState) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  act(() => document.dispatchEvent(new Event('visibilitychange')));
};

beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance', 'Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('counts the time the page is in sight, and no other', () => {
  const before = seconds();
  const { unmount } = renderHook(useTimeInSight);
  pass(150);
  expect(seconds() - before).toBe(120);
  look('hidden');
  expect(seconds() - before).toBe(150);
  pass(3600);
  expect(seconds() - before).toBe(150);
  look('visible');
  pass(20);
  act(() => window.dispatchEvent(new Event('pagehide')));
  expect(seconds() - before).toBe(170);
  unmount();
  pass(600);
  expect(seconds() - before).toBe(170);
});
