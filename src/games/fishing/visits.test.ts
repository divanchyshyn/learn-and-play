import { expect, it } from 'vitest';
import { ROUND_SECONDS, visitsAt } from './visits';
import type { Visit } from './visits';

const seconds = Array.from({ length: ROUND_SECONDS * 4 }, (_, i) => i / 2);

it('lets every visitor pass once in a round, with an empty sea between', () => {
  const round = seconds.filter((at) => at < ROUND_SECONDS).map(visitsAt);
  expect(new Set(round.flat().map(({ who }) => who))).toEqual(new Set(['shoal', 'orca', 'jellyfish', 'seal']));
  expect(round.filter((visits) => visits.length === 0).length).toBeGreaterThan(round.length / 4);
  expect(Math.max(...round.map((visits) => visits.length))).toBe(2);
});

it('moves each of them from one end to the other, and from the other side next time', () => {
  const seen = new Map<string, Visit>();
  for (const visit of seconds.flatMap(visitsAt)) {
    const before = seen.get(visit.key);
    expect(visit.share).toBeGreaterThanOrEqual(0);
    expect(visit.share).toBeLessThan(1);
    if (before) expect(visit.share).toBeGreaterThan(before.share);
    seen.set(visit.key, visit);
  }
  expect(seen.size).toBe(8);
  expect(seen.get('orca 0')!.from).toBe(-seen.get('orca 1')!.from);
});
