import { describe, expect, it } from 'vitest';
import { createRng, SKILL_IDS, skillOf, skillProgress, TOPICS } from '../maths';
import type { SkillId, TopicId } from '../maths';
import { createProgress } from '../progress/store';
import { TASKS } from '../test/tasks';
import type { Task } from '../test/tasks';
import { SKILLS_USED as IN_WORKSHOP } from '../workshop/rules';
import { games } from './registry';

const PLAYERS = 16;

/** Plays all the games in turn. `sure` is the share that is right at the first try. */
function play(seed: number, sure: number, most: number) {
  const rng = createRng(`growth ${seed}`);
  const progress = createProgress(null);
  /** Problems solved when each skill opened. */
  const opened = new Map<SkillId, number>();
  const begun: Record<string, { left: Task[]; level: number }> = {};
  const memory = () => progress.store.getState().memory;
  while (memory().solved < most) {
    const { slug, skills, levels, paid } = rng.pick(games);
    const game = (begun[slug] ??= { left: [], level: 0 });
    if (game.left.length === 0) {
      game.level = Math.min(levels, game.level + 1);
      game.left = TASKS[slug]!((count, only = skills) => progress.chooseProblems(only, count, rng.next()), game.level, rng);
    }
    progress.solveTask(game.left.shift()!.problems.map((problem) => ({ problem, firstTry: rng.chance(sure) })), paid);
    for (const id of memory().opened) if (!opened.has(id)) opened.set(id, memory().solved);
  }
  return { opened, memory: memory(), progress };
}

const players = (sure: number, most: number) => Array.from({ length: PLAYERS }, (_, seed) => play(seed, sure, most));
const middle = (numbers: number[]): number => numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)]!;
/** Problems solved when the first of these skills opens, for the player in the middle. */
const opensAfter = (runs: ReturnType<typeof players>, ...ids: SkillId[]): number =>
  middle(runs.map(({ opened }) => Math.min(...ids.map((id) => opened.get(id) ?? Infinity))));

describe('the maths grows with the player', () => {
  it('opens the next numbers in good time for one who knows them', () => {
    const runs = players(0.95, 700);
    console.log(`opens after ` + SKILL_IDS.map((id) => `${id} ${opensAfter(runs, id)}`).join(', '));
    expect(opensAfter(runs, 'plus100')).toBeLessThanOrEqual(60);
    for (const id of ['table2', 'table5', 'table10'] as const) expect(opensAfter(runs, id)).toBeLessThanOrEqual(150);
    expect(opensAfter(runs, 'divide2', 'divide5', 'divide10')).toBeLessThanOrEqual(250);
    expect(opensAfter(runs, 'plus1000')).toBeLessThanOrEqual(450);
  }, 30_000);

  it('takes longer for one who has to practise', () => {
    const runs = players(0.8, 500);
    console.log(`opens after ` + SKILL_IDS.map((id) => `${id} ${opensAfter(runs, id)}`).join(', '));
    expect(opensAfter(runs, 'table2')).toBeLessThanOrEqual(300);
  }, 30_000);

  it('does not open for one who guesses', () => {
    for (const { memory } of players(0.25, 500)) expect(memory.opened).toEqual(['bonds20', 'plus20', 'minus20']);
  }, 30_000);

  it('lets every skill in the games stick in the end', () => {
    const runs = players(0.95, 2500);
    const never = SKILL_IDS.filter((id) => !(IN_WORKSHOP as readonly SkillId[]).includes(id) && runs.every(({ memory }) => !skillProgress(memory, id).sticks));
    expect(never).toEqual([]);
  }, 60_000);

  it('gives one who knows everything few sums to 20, in every game', () => {
    const { progress } = play(1, 0.97, 2500);
    for (const { slug, skills } of games) {
      const rng = createRng(slug);
      const topics = Array.from({ length: 150 }, () => TASKS[slug]!((count, only = skills) => progress.chooseProblems(only, count, rng.next()), 11, rng))
        .flat().flatMap(({ problems }) => problems.map(({ skill }) => skillOf(skill).topic));
      const share = (topic: TopicId): number => topics.filter((other) => other === topic).length / topics.length;
      console.log(`${slug}: ${(Object.keys(TOPICS) as TopicId[]).filter((topic) => share(topic) > 0).map((topic) => `${topic} ${Math.round(share(topic) * 100)} %`).join(', ')}`);
      expect(share('to20'), slug).toBeLessThanOrEqual(0.15);
    }
  }, 60_000);
});

it('has a home for every skill, so that no topic for adults does nothing', () => {
  const used = new Set<SkillId>([...IN_WORKSHOP, ...games.flatMap(({ skills }) => skills)]);
  expect(SKILL_IDS.filter((id) => !used.has(id))).toEqual([]);
});
