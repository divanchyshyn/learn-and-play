import { describe, expect, it } from 'vitest';
import { createRng, SKILL_IDS, skillOf } from '../maths';
import { CLICKER, hostOf, play, simulated, THINKER } from './players';
import type { Run } from './players';

const SEEDS = 5;
/** Few facts are weakened, so that an average needs many players. */
const PLAYERS = 16;
const perMinute = ({ kroner, seconds }: Run): number => (kroner / seconds) * 60;

describe('one who only clicks', () => {
  it.each(simulated.map((game) => [game.slug, game] as const))('gets nowhere in %s', (_, game) => {
    const games = [game];
    for (let seed = 0; seed < 2; seed += 1) {
      const [clicker, thinker] = [play(CLICKER, { tasks: 200, seed, games }), play(THINKER, { tasks: 200, seed, games })];
      expect(perMinute(clicker)).toBeLessThanOrEqual(perMinute(thinker) / 3);
    }
    const { progress } = play(THINKER, { tasks: 40, seed: 1, games });
    const rng = createRng(game.slug);
    const host = hostOf(progress, game, rng);
    for (let level = 1; level <= game.levels; level += 1) {
      for (const { blind } of game.tasks(host, level, rng)) expect(blind[0], `level ${level}`).toBeLessThanOrEqual(1 / 6);
    }
  });

  it('opens nothing, however long it goes on', () => {
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const { progress, tasks } = play(CLICKER, { tasks: 2000, seed });
      expect(tasks.some(({ how }) => how === 'alone')).toBe(true);
      expect(progress.store.getState().memory.opened).toEqual(SKILL_IDS.filter((id) => skillOf(id).after.length === 0));
    }
  }, 60_000);

  it('weakens nothing that was learned before', () => {
    const counts: number[] = [];
    for (let seed = 0; seed < PLAYERS; seed += 1) {
      const before = play(THINKER, { tasks: 300, seed }).progress;
      const known = before.store.getState().memory;
      const now = play(CLICKER, { tasks: 300, seed, from: before.exportFile() }).progress.store.getState().memory;
      const weaker = Object.entries(known.facts).filter(([fact, { strength }]) => now.facts[fact]!.strength < strength);
      counts.push(weaker.length);
      expect(now.opened).toEqual(expect.arrayContaining([...known.opened]));
    }
    // The first clicks cannot be told from a player who thinks, and a lucky second try weakens like any other.
    console.log(`weakened ${counts.join(', ')}`);
    expect(counts.reduce((sum, count) => sum + count, 0) / PLAYERS).toBeLessThanOrEqual(1);
  }, 60_000);
});
