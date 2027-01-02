import { describe, expect, it } from 'vitest';
import { createRng, SKILL_IDS, skillOf, stagesOf, STRANDS, TOPICS } from '../maths';
import type { Strand, TopicId } from '../maths';
import { CLICKER, everyGame, everySkill, hostOf, play, pretended, simulated, STRUGGLER, THINKER } from './players';
import type { Player, Run } from './players';
import { ROOM } from './room';

/** The whole ladder, with stand-ins for the games that are planned. Every new game is tested here by itself. */

const SEEDS = 5;
const TASKS = 1000;
const HALF: Player = { thinks: { alone: 0.5, helped: 0.5 } };
const perMinute = ({ kroner, seconds }: Run): number => (kroner / seconds) * 60;

/** Plays, and notes after how many tasks each strand came to each stage. */
function climb(player: Player, seed: number) {
  const reached: Record<Strand, number[]> = { number: [], space: [], pattern: [] };
  const run = play(player, {
    tasks: TASKS, seed,
    after: (progress, tasks) => {
      const stages = stagesOf(progress.store.getState().memory, progress.course());
      for (const strand of STRANDS) while (reached[strand].length < stages[strand] - 1) reached[strand].push(tasks);
    },
  });
  const met = new Set<string>();
  /** The longest time without anything new. */
  let [wait, last] = [0, 0];
  run.tasks.forEach(({ fact }, i) => {
    if (met.has(fact)) return;
    met.add(fact);
    wait = Math.max(wait, i - last);
    last = i;
  });
  const asked = Object.fromEntries((Object.keys(TOPICS) as TopicId[]).map((topic) => [topic, run.tasks.filter(({ skill }) => skillOf(skill).topic === topic).length])) as Record<TopicId, number>;
  const { memory } = run.progress.store.getState();
  return { run, reached, asked, opened: memory.opened.length, met: met.size, wait: Math.max(wait, TASKS - last) };
}

const middle = (numbers: readonly number[]): number => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)]!;
function climbs(name: string, player: Player) {
  const all = Array.from({ length: SEEDS }, (_, seed) => climb(player, seed));
  const at = (strand: Strand, stage: number): string => {
    const when = middle(all.map(({ reached }) => reached[strand][stage - 2] ?? Infinity));
    return when === Infinity ? '–' : String(when);
  };
  console.log([
    `${name}: ${STRANDS.map((strand) => `${strand} ${[2, 3, 4].map((stage) => at(strand, stage)).join(' / ')}`).join(', ')}`,
    `asked ${(Object.keys(TOPICS) as TopicId[]).map((topic) => `${topic} ${middle(all.map(({ asked }) => asked[topic]))}`).join(', ')}`,
    `opened ${middle(all.map(({ opened }) => opened))} of ${SKILL_IDS.length}, ${middle(all.map(({ met }) => met))} things met, never more than ${Math.max(...all.map(({ wait }) => wait))} tasks without a new one`,
  ].join('\n'));
  return all;
}

describe('the ladder', () => {
  const START = SKILL_IDS.filter((id) => skillOf(id).after.length === 0).length;

  it('always has something new for one who thinks, in every strand', () => {
    for (const { reached, wait, asked } of climbs('thinker', THINKER)) {
      expect(wait).toBeLessThanOrEqual(80 * ROOM);
      for (const strand of STRANDS) expect(reached[strand].length, strand).toBeGreaterThanOrEqual(3);
      // The strands grow side by side: none is forgotten.
      for (const topic of ['map', 'shapes', 'building', 'patterns', 'time'] as const) expect(asked[topic], topic).toBeGreaterThanOrEqual((TASKS * 0.04) / ROOM);
    }
  }, 30_000);

  it('moves for one who struggles, and for one who is right half of the time, only slower', () => {
    const strugglers = climbs('struggler', STRUGGLER);
    // About 1 in 4 of them stays at the first stage in two strands.
    expect(middle(strugglers.map(({ reached }) => STRANDS.filter((strand) => reached[strand].length > 0).length))).toBeGreaterThanOrEqual(2);
    for (const { opened, wait } of strugglers) {
      expect(opened).toBeGreaterThanOrEqual(START + 10 / ROOM);
      expect(wait).toBeLessThanOrEqual(110 * ROOM);
    }
    for (const { opened, wait } of climbs('right half of the time', HALF)) {
      expect(opened).toBeGreaterThanOrEqual(START + 6 / ROOM);
      expect(wait).toBeLessThanOrEqual(110 * ROOM);
    }
  }, 30_000);
});

/** Games that do not have two tries yet say so in their own `simulate.ts`. */
const withTwoTries = everyGame.filter(({ endless }) => !endless);

describe('one who only clicks', () => {
  it.each(withTwoTries.map((game) => [game.slug, game] as const))('gets nowhere in %s', (_, game) => {
    const games = [game];
    for (let seed = 0; seed < 2; seed += 1) {
      const [clicker, thinker] = [play(CLICKER, { tasks: 400, seed, games }), play(THINKER, { tasks: 400, seed, games })];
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
      const { progress, tasks } = play(CLICKER, { tasks: 2000, seed, games: withTwoTries });
      expect(tasks.some(({ how }) => how === 'alone')).toBe(true);
      expect(progress.store.getState().memory.opened).toEqual(SKILL_IDS.filter((id) => skillOf(id).after.length === 0));
    }
  }, 30_000);

  it('weakens nothing that was learned before', () => {
    const counts: number[] = [];
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const before = play(THINKER, { tasks: 300, seed }).progress;
      const known = before.store.getState().memory;
      const now = play(CLICKER, { tasks: 300, seed, games: withTwoTries, from: before.exportFile() }).progress.store.getState().memory;
      const weaker = Object.entries(known.facts).filter(([fact, { strength }]) => now.facts[fact]!.strength < strength);
      counts.push(weaker.length);
      expect(now.opened).toEqual(expect.arrayContaining([...known.opened]));
    }
    // The first clicks cannot be told from a player who thinks, and one player can be unlucky with them.
    expect(counts.reduce((sum, count) => sum + count, 0) / SEEDS).toBeLessThanOrEqual(1 * ROOM);
    expect(Math.max(...counts)).toBeLessThanOrEqual(3 * ROOM);
  }, 30_000);
});

it('has a stand-in for everything that no game has yet, and only for that', () => {
  const real = simulated.flatMap(({ skills }) => skills);
  expect(pretended.flatMap(({ skills }) => skills).filter((id) => real.includes(id))).toEqual([]);
  expect(SKILL_IDS.filter((id) => !everySkill.has(id))).toEqual([]);
});
