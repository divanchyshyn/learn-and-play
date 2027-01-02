import { expect } from 'vitest';
import { createRng, SKILL_IDS } from '../maths';
import type { SkillId } from '../maths';
import { vehicles } from '../vehicles/registry';
import { dearestSeen, LEAST, makeBill, MOST_DEARER, pricedFor, shelfOf } from '../workshop/rules';
import { LEARNER, play, simulated, visit } from './players';
import type { Played } from './players';

/** Somebody who plays shifts and builds all the vehicles. */
export interface Builder {
  /** Tasks right at the first try, of ten. */
  sure: number;
  /** The share of the others that are right at the second. Left out: all of them. */
  helped?: number;
  /** An adult has turned everything else off. */
  skills?: readonly SkillId[];
  /** The games that are played. Left out: all of them. */
  plays?: readonly string[];
  /** Which part is bought next. */
  wants: 'cheapest' | 'dearest' | 'any';
  /** Has practised first, and bought one part, so that the next prices follow what is open. */
  practised?: boolean;
  /** Skills an adult has turned on. */
  on?: readonly SkillId[];
}

let saved: string[] | undefined;
/** Progress after 150 tasks, for a few different players. It is slow to make, so they share it. */
const practised = () => saved ??= Array.from({ length: 4 }, (_, seed) => {
  const { progress } = play(LEARNER, { tasks: 150, seed: `practised ${seed}` });
  progress.buyPart({ vehicle: 'tugboat', part: 'engine', price: progress.store.getState().kroner });
  return progress.exportFile();
});

/** Plays shifts until every vehicle is built and launched. Gives what was solved for each part of each of them. */
export function build(seed: number, { sure, helped = 1, skills, plays, wants, practised: ready, on = [] }: Builder): Played[][][] {
  const rng = createRng(`builds ${seed}`);
  const { progress, next: solve } = visit({ thinks: { alone: sure / 10, helped } }, {
    seed: `player ${seed}`,
    ...(plays && { games: simulated.filter(({ slug }) => plays.includes(slug)) }),
    ...(ready && { from: practised()[seed % 4]! }),
  });
  if (skills) progress.switchSkills(SKILL_IDS.filter((id) => !skills.includes(id)), false);
  progress.switchSkills(on, true);
  const all: Played[][][] = [];
  let parts: Played[][] = [];
  /** The price of what stood on the shelf before the last purchase. */
  const seen = new Map<string, number>();
  for (;;) {
    const vehicle = vehicles[all.length];
    if (!vehicle) return all;
    const { slug } = vehicle;
    const state = progress.store.getState();
    const built = state.vehicles[slug];
    const open = pricedFor(state, built, state.vehicles[vehicles[all.length - 1]?.slug ?? '']);
    const dearest = dearestSeen(state);
    const shelf = shelfOf(vehicle, built, open, all.length, dearest);
    for (const { offer: { part, price } } of shelf) {
      const before = seen.get(`${slug} ${part}`);
      // A price that is seen stays, and a new one is no shock.
      if (before !== undefined) expect(price, `${slug} ${part}`).toBe(before);
      else if (dearest !== null) expect(price, `${slug} ${part}`).toBeLessThanOrEqual(Math.max(LEAST, dearest * MOST_DEARER));
      seen.set(`${slug} ${part}`, price);
    }
    progress.keepOffers(slug, shelf.map(({ offer }) => offer));
    if (shelf.length === 0) {
      progress.launchVehicle(slug);
      all.push(parts);
      parts = [];
      continue;
    }
    const sorted = [...shelf].sort((a, b) => a.offer.price - b.offer.price);
    const { offer } = wants === 'any' ? rng.pick(shelf) : wants === 'cheapest' ? sorted[0]! : sorted.at(-1)!;
    const solved: Played[] = [];
    while (progress.store.getState().kroner < offer.price) {
      solved.push(solve());
      if (solved.length > 60) throw new Error(`Stuck: ${offer.price} kr for ${offer.part}`);
    }
    const bill = makeBill(offer, progress.store.getState().kroner, open, `${seed}`);
    expect(progress.buyPart({ vehicle: slug, part: offer.part, price: offer.price, solved: bill.problems.map((problem) => ({ problem, how: 'alone' })) })).toBe(true);
    parts.push(solved);
  }
}
