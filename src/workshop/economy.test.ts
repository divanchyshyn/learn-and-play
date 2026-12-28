import { describe, expect, it } from 'vitest';
import { createRng, SKILL_IDS } from '../maths';
import type { SkillId } from '../maths';
import { games } from '../games/registry';
import { createProgress } from '../progress/store';
import { TASKS } from '../test/tasks';
import type { Task } from '../test/tasks';
import { vehicles } from '../vehicles/registry';
import { makeBill, pricedFor, shelfOf } from './rules';

const tugboat = vehicles.find(({ slug }) => slug === 'tugboat')!;
const PLAYERS = 60;

interface Player {
  /** Problems right at the first try, of ten. */
  sure: number;
  skills: readonly SkillId[];
  /** Which part is bought next. */
  wants: 'cheapest' | 'dearest' | 'any';
  /** Has practised first, and bought one part, so that the next prices follow what is open. */
  practised?: boolean;
}

/** Progress after 300 problems, for a few different players. It is slow to make, so they share it. */
const practised = Array.from({ length: 4 }, (_, seed) => {
  const progress = createProgress(null);
  for (let i = 0; i < 300; i += 1) {
    progress.solveTask(progress.chooseProblems(SKILL_IDS, 1, `${seed} ${i}`).map((problem) => ({ problem, firstTry: i % 5 > 0 })));
  }
  progress.buyPart({ vehicle: 'tugboat', part: 'engine', price: progress.store.getState().kroner });
  return progress.exportFile();
});

/** Plays the games until the tugboat is finished. Gives what was solved for each part. */
function build(seed: number, { sure, skills, wants, practised: ready }: Player): Task[][] {
  const rng = createRng(`player ${seed}`);
  const progress = createProgress(null);
  /** The tasks left in the level that is begun, and how many levels are begun, for each game. */
  const begun: Record<string, { left: Task[]; level: number }> = {};
  const playable = games.filter((game) => game.skills.some((id) => skills.includes(id)));
  /** The next task in any game. */
  const solve = (): Task => {
    const { slug, skills: used, levels, paid } = rng.pick(playable);
    const game = (begun[slug] ??= { left: [], level: ready ? 5 : 0 });
    const choose = (count: number, only: readonly SkillId[] = used) =>
      progress.chooseProblems(only.filter((id) => skills.includes(id)), count, `${seed} ${rng.next()}`);
    if (game.left.length === 0) {
      game.level = Math.min(levels, game.level + 1);
      game.left = TASKS[slug]!(choose, game.level, rng);
    }
    const task = game.left.shift()!;
    progress.solveTask(task.problems.map((problem) => ({ problem, firstTry: rng.chance(sure / 10) })), paid);
    return task;
  };
  if (ready) progress.importFile(practised[seed % practised.length]!);
  const parts: Task[][] = [];
  for (;;) {
    const state = progress.store.getState();
    const built = state.vehicles.tugboat;
    const open = pricedFor(state, built);
    const shelf = shelfOf(tugboat, built, open, true);
    if (shelf.length === 0) return parts;
    const sorted = [...shelf].sort((a, b) => a.offer.price - b.offer.price);
    const { offer } = wants === 'any' ? rng.pick(shelf) : wants === 'cheapest' ? sorted[0]! : sorted.at(-1)!;
    const solved: Task[] = [];
    while (progress.store.getState().kroner < offer.price) {
      solved.push(solve());
      if (solved.length > 60) throw new Error(`Stuck: ${offer.price} kr for ${offer.part}`);
    }
    const bill = makeBill(offer, progress.store.getState().kroner, open, `${seed}`);
    expect(progress.buyPart({ vehicle: 'tugboat', part: offer.part, price: offer.price, solved: bill.problems.map((problem) => ({ problem, firstTry: true })) })).toBe(true);
    parts.push(solved);
  }
}

const TO_20: SkillId[] = ['bonds20', 'plus20', 'minus20', 'missing20'];
const players: [string, Player, [least: number, most: number]][] = [
  ['new, plays everything', { sure: 8, skills: SKILL_IDS, wants: 'any' }, [20, 90]],
  ['new, takes the dearest part', { sure: 5, skills: SKILL_IDS, wants: 'dearest' }, [20, 90]],
  ['only ever practises to 20', { sure: 3, skills: TO_20, wants: 'dearest' }, [20, 90]],
  ['has practised 300 problems', { sure: 8, skills: SKILL_IDS, wants: 'any', practised: true }, [40, 160]],
];

describe('a player who only earns from solved problems', () => {
  it.each(players)('%s: always reaches the next part, and finishes', (name, player, [least, most]) => {
    const runs = Array.from({ length: PLAYERS }, (_, seed) => build(seed, player));
    const problems = (tasks: readonly Task[]) => tasks.reduce((sum, task) => sum + task.problems.length, 0);
    const totals = runs.map((run) => problems(run.flat())).sort((a, b) => a - b);
    const minutes = runs.map((run) => run.flat().reduce((sum, { seconds }) => sum + seconds, 0) / 60).sort((a, b) => a - b);
    const longest = Math.max(...runs.flat().map((tasks) => tasks.length));
    console.log(`${name}: ${totals[0]}–${totals.at(-1)} problems for the tugboat, ${totals[PLAYERS / 2]} in the middle and ${minutes[PLAYERS / 2]!.toFixed(0)} minutes, at most ${longest} tasks for one part`);
    expect(totals[PLAYERS / 2]).toBeGreaterThanOrEqual(least);
    expect(totals[PLAYERS / 2]).toBeLessThanOrEqual(most);
    expect(longest).toBeLessThanOrEqual(30);
    if (!player.practised) expect(runs.every(([first]) => first!.length === 0)).toBe(true);
  });
});
