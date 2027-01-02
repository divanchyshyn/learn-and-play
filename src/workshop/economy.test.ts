import { describe, expect, it } from 'vitest';
import { INSTALLED } from '../games/installed';
import { createRng, SKILL_IDS, SKILLS, TOPICS } from '../maths';
import type { SkillId, TopicId } from '../maths';
import { LEARNER, play, simulated, visit } from '../test/players';
import type { Played } from '../test/players';
import { vehicles } from '../vehicles/registry';
import { dearestSeen, LEAST, makeBill, MOST_DEARER, pricedFor, shelfOf } from './rules';

const PLAYERS = 12;

interface Builder {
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

/** Progress after 300 tasks, for a few different players. It is slow to make, so they share it. */
const practised = Array.from({ length: 4 }, (_, seed) => {
  const { progress } = play(LEARNER, { tasks: 150, seed: `practised ${seed}` });
  progress.buyPart({ vehicle: 'tugboat', part: 'engine', price: progress.store.getState().kroner });
  return progress.exportFile();
});

/** Plays shifts until every vehicle is built and launched. Gives what was solved for each part of each of them. */
function build(seed: number, { sure, helped = 1, skills, plays, wants, practised: ready, on = [] }: Builder): Played[][][] {
  const rng = createRng(`builds ${seed}`);
  const { progress, next: solve } = visit({ thinks: { alone: sure / 10, helped } }, {
    seed: `player ${seed}`,
    ...(plays && { games: simulated.filter(({ slug }) => plays.includes(slug)) }),
    ...(ready && { from: practised[seed % practised.length]! }),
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

const TO_20: SkillId[] = ['bonds20', 'plus20', 'minus20', 'missing20'];
/** Help pays half, so one who needs much of it solves more for the same part. */
const players: [string, Builder, [least: number, most: number]][] = [
  ['new, plays everything', { sure: 8, wants: 'any' }, [50, 140]],
  ['new, takes the dearest part', { sure: 5, wants: 'dearest' }, [50, 190]],
  ['new, plays three games', { sure: 8.5, plays: ['catapult', 'bridge', 'fishing'], wants: 'any' }, [35, 140]],
  ['struggles', { sure: 5.5, helped: 0.5, wants: 'any' }, [50, 190]],
  ['only ever practises to 20', { sure: 3, skills: TO_20, wants: 'dearest' }, [50, 190]],
  ['has practised 300 problems', { sure: 8, wants: 'any', practised: true }, [50, 150]],
];

describe('a player who only earns from solved problems', () => {
  it.each(players)('%s: always reaches the next part, and finishes', (name, player, [least, most]) => {
    const runs = Array.from({ length: PLAYERS }, (_, seed) => build(seed, player));
    const problems = (tasks: readonly Played[]) => tasks.reduce((sum, { task }) => sum + task.problems.length, 0);
    let before = 0;
    // A quarter of an hour a day finishes the first vehicle within four days.
    for (const run of runs) expect(run[0]!.flat().reduce((sum, { seconds }) => sum + seconds, 0) / 60).toBeLessThanOrEqual(60);
    vehicles.forEach(({ slug }, place) => {
      const built = runs.map((run) => run[place]!);
      const totals = built.map((parts) => problems(parts.flat())).sort((a, b) => a - b);
      const minutes = built.map((parts) => parts.flat().reduce((sum, { seconds }) => sum + seconds, 0) / 60).sort((a, b) => a - b);
      const longest = Math.max(...built.flat().map((tasks) => tasks.length));
      console.log(`${name}, ${slug}: ${totals[0]}–${totals.at(-1)} problems, ${totals[PLAYERS / 2]} in the middle and ${minutes[PLAYERS / 2]!.toFixed(0)} minutes, at most ${longest} tasks for one part`);
      // The first vehicle is quick, so that something is finished soon. It is half as much for one who has practised, too.
      expect(totals[PLAYERS / 2]).toBeGreaterThanOrEqual(place === 0 ? least / 2 : least);
      expect(totals[PLAYERS / 2]).toBeLessThanOrEqual(most);
      // There is something to buy at least every second shift.
      expect(longest).toBeLessThanOrEqual(24);
      // Every vehicle is at least about as much work as the one before.
      expect(minutes[PLAYERS / 2]!).toBeGreaterThanOrEqual(before * 0.9);
      before = minutes[PLAYERS / 2]!;
      expect(Math.max(...built.flat().map((tasks) => tasks.reduce((sum, { seconds }) => sum + seconds, 0) / 60))).toBeLessThanOrEqual(player.helped === undefined ? 6 : 12);
    });
    if (!player.practised) expect(runs.every(([tugboat]) => tugboat![0]!.length === 0)).toBe(true);
  }, 20_000);
});

const topics: [string, readonly SkillId[]][] = [
  // Only those that a game practises. The others come by themselves.
  ...(Object.keys(TOPICS) as TopicId[]).map((topic): [string, SkillId[]] => [TOPICS[topic].en, SKILLS.filter(({ id, topic: of }) => of === topic && INSTALLED.has(id)).map(({ id }) => id)]).filter(([, ids]) => ids.length > 0),
  ['everything', SKILL_IDS],
];

/** An adult may open numbers long before the player has come to them. The prices must still be what the games can pay. */
it.each(topics)('takes no longer when an adult turns on %s for a new player', (name, on) => {
  const runs = Array.from({ length: PLAYERS / 2 }, (_, seed) => build(seed, { sure: 8.5, wants: 'any', on }));
  const minutes = (tasks: readonly Played[]) => tasks.reduce((sum, { seconds }) => sum + seconds, 0) / 60;
  const slowest = Math.max(...runs.flat().map((parts) => minutes(parts.flat())));
  const longest = Math.max(...runs.flat(2).map(minutes));
  console.log(`${name}: at most ${slowest.toFixed(0)} minutes for a vehicle, and ${longest.toFixed(1)} for a part`);
  expect(slowest).toBeLessThanOrEqual(40);
  // Three long tasks in Roveren are nearly five minutes of it.
  expect(longest).toBeLessThanOrEqual(5.5);
});
