import { describe, expect, it } from 'vitest';
import { createRng, SKILL_IDS } from '../maths';
import type { SkillId } from '../maths';
import { createProgress } from '../progress/store';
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

/** Plays until the tugboat is finished. Gives the problems solved for each part. */
function build(seed: number, { sure, skills, wants, practised: ready }: Player): number[] {
  const rng = createRng(`player ${seed}`);
  const progress = createProgress(null);
  const solve = () => {
    const [problem] = progress.chooseProblems(skills, 1, `${seed} ${rng.next()}`);
    progress.solveTask([{ problem: problem!, firstTry: rng.chance(sure / 10) }]);
  };
  if (ready) progress.importFile(practised[seed % practised.length]!);
  const counts: number[] = [];
  for (;;) {
    const state = progress.store.getState();
    const built = state.vehicles.tugboat;
    const open = pricedFor(state, built);
    const shelf = shelfOf(tugboat, built, open, true);
    if (shelf.length === 0) return counts;
    const sorted = [...shelf].sort((a, b) => a.offer.price - b.offer.price);
    const { offer } = wants === 'any' ? rng.pick(shelf) : wants === 'cheapest' ? sorted[0]! : sorted.at(-1)!;
    let solved = 0;
    while (progress.store.getState().kroner < offer.price) {
      solve();
      solved += 1;
      if (solved > 60) throw new Error(`Stuck: ${offer.price} kr for ${offer.part}`);
    }
    const bill = makeBill(offer, progress.store.getState().kroner, open, `${seed}`);
    expect(progress.buyPart({ vehicle: 'tugboat', part: offer.part, price: offer.price, solved: bill.problems.map((problem) => ({ problem, firstTry: true })) })).toBe(true);
    counts.push(solved);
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
    const totals = runs.map((run) => run.reduce((sum, n) => sum + n, 0)).sort((a, b) => a - b);
    const longest = Math.max(...runs.flat());
    console.log(`${name}: ${totals[0]}–${totals.at(-1)} problems for the tugboat, ${totals[PLAYERS / 2]} in the middle, at most ${longest} for one part`);
    expect(totals[PLAYERS / 2]).toBeGreaterThanOrEqual(least);
    expect(totals[PLAYERS / 2]).toBeLessThanOrEqual(most);
    expect(longest).toBeLessThanOrEqual(30);
    if (!player.practised) expect(runs.every(([first]) => first === 0)).toBe(true);
  });
});
