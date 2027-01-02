import { describe, expect, it } from 'vitest';
import { SKILL_IDS, skillOf, stagesOf, STRANDS, TOPICS } from '../maths';
import type { SkillId, Strand, TopicId } from '../maths';
import { IN_WORKSHOP } from '../games/installed';
import { HALF, play, simulated, STRUGGLER, THINKER } from './players';
import type { Player } from './players';

/** The whole ladder, in real shifts with every game. Every new game is tested here by itself. */

const SEEDS = 5;
const TASKS = 1000;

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
      expect(wait).toBeLessThanOrEqual(80);
      for (const strand of STRANDS) expect(reached[strand].length, strand).toBeGreaterThanOrEqual(3);
      // The strands grow side by side: none is forgotten.
      for (const topic of ['map', 'shapes', 'building', 'patterns', 'time'] as const) expect(asked[topic], topic).toBeGreaterThanOrEqual(TASKS * 0.04);
    }
  }, 60_000);

  it('moves for one who struggles, and for one who is right half of the time, only slower', () => {
    const strugglers = climbs('struggler', STRUGGLER);
    for (const { reached } of strugglers) expect(STRANDS.filter((strand) => reached[strand].length > 0).length).toBeGreaterThanOrEqual(2);
    for (const { opened, wait } of strugglers) {
      expect(opened).toBeGreaterThanOrEqual(START + 10);
      expect(wait).toBeLessThanOrEqual(110);
    }
    const halves = climbs('right half of the time', HALF);
    // The second stage with numbers, which is most of what the games are about.
    expect(middle(halves.map(({ reached }) => reached.number[0] ?? Infinity))).toBeLessThanOrEqual(400);
    for (const { opened, wait } of halves) {
      expect(opened).toBeGreaterThanOrEqual(START + 6);
      expect(wait).toBeLessThanOrEqual(110);
    }
  }, 60_000);
});

it('has a game or the Workshop for every skill', () => {
  const inGames = new Set<SkillId>([...simulated.flatMap(({ skills }) => skills), ...IN_WORKSHOP]);
  expect(SKILL_IDS.filter((id) => !inGames.has(id))).toEqual([]);
});
