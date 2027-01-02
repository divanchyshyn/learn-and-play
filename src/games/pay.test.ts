import { describe, expect, it } from 'vitest';
import { createRng } from '../maths';
import { payFor } from '../progress/pay';
import type { ProgressStore } from '../progress/store';
import { hostOf, LEARNER, play, simulated } from '../test/players';
import type { SimulatedGame } from '../test/players';

/** The best paid game gives no more than this many times the worst paid. */
const MOST_UNEVEN = 2;
const LEVELS = 20;

const perMinute = (game: SimulatedGame, players: readonly ProgressStore[]): number => {
  let [kroner, seconds] = [0, 0];
  players.forEach((progress, seed) => {
    const rng = createRng(`${game.slug} ${seed}`);
    const level = Math.min(game.levels, progress.levelOf(game.slug));
    for (let i = 0; i < LEVELS; i += 1) {
      for (const task of game.tasks(hostOf(progress, game, rng), level, rng)) {
        // Without one it could neither be paid nor remembered.
        expect(task.problems.length, game.slug).toBeGreaterThan(0);
        kroner += payFor(task.problems.map((problem) => ({ problem, how: 'alone' })), game);
        seconds += task.seconds;
      }
    }
  });
  return (kroner / seconds) * 60;
};

describe.each([['new', 1], ['learning', 100], ['practised', 400]] as const)('for a %s player', (name, tasks) => {
  const players = Array.from({ length: 6 }, (_, seed) => play(LEARNER, { tasks, seed: `pay ${seed}` }).progress);

  it('pays about the same a minute in every game', () => {
    const all = simulated.map((game) => [game.slug, perMinute(game, players)] as const);
    console.log(`${name}: ${all.map(([slug, kroner]) => `${slug} ${kroner.toFixed(1)}`).join(', ')} kr a minute`);
    const kroner = all.map(([, each]) => each);
    expect(Math.max(...kroner) / Math.min(...kroner)).toBeLessThanOrEqual(MOST_UNEVEN);
  });
});

it('never pays a turn of two sums as two tasks', () => {
  const { paid, worth = 1 } = simulated.find(({ slug }) => slug === 'snakes-and-ladders')!;
  expect(paid! * worth).toBeLessThan(2);
});
