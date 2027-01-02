import { describe, expect, it } from 'vitest';
import { createRng, SKILL_IDS, skillOf, skillProgress, TOPICS } from '../maths';
import type { SkillId, TopicId } from '../maths';
import { hostOf, play, simulated } from '../test/players';
import type { Player } from '../test/players';
import { IN_WORKSHOP, INSTALLED } from './installed';
import { ROOM } from '../test/room';

const PLAYERS = 16;

/** Plays the games that are here, and nothing that is only planned. `sure` is the share that is right at the first try. */
function grow(seed: number, sure: number, tasks: number) {
  /** Problems solved when each skill opened. */
  const opened = new Map<SkillId, number>();
  const player: Player = { thinks: { alone: sure, helped: 0.8 } };
  const { progress } = play(player, {
    tasks, seed, games: simulated, installed: INSTALLED,
    after: ({ store }) => {
      const { memory } = store.getState();
      for (const id of memory.opened) if (!opened.has(id)) opened.set(id, memory.solved);
    },
  });
  return { opened, progress, memory: progress.store.getState().memory };
}

const players = (sure: number, tasks: number) => Array.from({ length: PLAYERS }, (_, seed) => grow(seed, sure, tasks));
const middle = (numbers: number[]): number => numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)]!;
/** Problems solved when the first of these skills opens, for the player in the middle. */
const opensAfter = (runs: ReturnType<typeof players>, ...ids: SkillId[]): number =>
  middle(runs.map(({ opened }) => Math.min(...ids.map((id) => opened.get(id) ?? Infinity))));
const told = (runs: ReturnType<typeof players>): void =>
  console.log(`opens after ${SKILL_IDS.filter((id) => INSTALLED.has(id)).map((id) => `${id} ${opensAfter(runs, id)}`).join(', ')}`);

describe('the maths grows with the player', () => {
  it('opens the next numbers in good time for one who knows them', () => {
    const runs = players(0.95, 700);
    told(runs);
    expect(opensAfter(runs, 'plus100')).toBeLessThanOrEqual(60 * ROOM);
    // Four times what was promised: they wait for counting in twos and fives, which shares its time with the other games. See "13, the balance" in `docs/PLAN.md`.
    for (const id of ['table2', 'table5', 'table10'] as const) expect(opensAfter(runs, id)).toBeLessThanOrEqual(150 * 4);
    expect(opensAfter(runs, 'divide2', 'divide5', 'divide10')).toBeLessThanOrEqual(250 * 3);
    expect(opensAfter(runs, 'plus1000')).toBeLessThanOrEqual(450 * 1.6);
  }, 30_000);

  it('takes longer for one who has to practise', () => {
    const runs = players(0.8, 800);
    told(runs);
    expect(opensAfter(runs, 'table2')).toBeLessThanOrEqual(300 * 2.5);
  }, 30_000);

  it('does not open for one who guesses', () => {
    const first = SKILL_IDS.filter((id) => skillOf(id).after.length === 0);
    // A skill with few sorts of tasks can be guessed open once in a while.
    const lucky = players(0.25, 250).filter(({ memory }) => memory.opened.length > first.length);
    expect(lucky.length).toBeLessThanOrEqual(1);
  }, 30_000);

  it('lets every skill in the games stick in the end', () => {
    const runs = players(0.95, 1300);
    const inGames = [...INSTALLED].filter((id) => !(IN_WORKSHOP as readonly SkillId[]).includes(id));
    expect(inGames.filter((id) => runs.every(({ memory }) => !skillProgress(memory, id).sticks))).toEqual([]);
  }, 60_000);

  it('gives one who knows everything few sums to 20, in every game', () => {
    const { progress } = grow(1, 0.97, 1300);
    for (const game of simulated) {
      const rng = createRng(game.slug);
      const topics = Array.from({ length: 150 }, () => game.tasks(hostOf(progress, game, rng), 11, rng))
        .flat().flatMap(({ problems }) => problems.map(({ skill }) => skillOf(skill).topic));
      const share = (topic: TopicId): number => topics.filter((other) => other === topic).length / topics.length;
      console.log(`${game.slug}: ${(Object.keys(TOPICS) as TopicId[]).filter((topic) => share(topic) > 0).map((topic) => `${topic} ${Math.round(share(topic) * 100)} %`).join(', ')}`);
      expect(share('to20'), game.slug).toBeLessThanOrEqual(0.15 * ROOM);
    }
  }, 60_000);
});
