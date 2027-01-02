import { describe, expect, it } from 'vitest';
import { INSTALLED } from '../games/installed';
import { createRng, SKILL_IDS, SKILLS, TOPICS } from '../maths';
import type { SkillId, TopicId } from '../maths';
import { createProgress } from '../progress/store';
import { simulated } from '../test/players';
import type { Task } from '../test/simulation';
import { vehicles } from '../vehicles/registry';
import { dearestSeen, LEAST, makeBill, MOST_DEARER, pricedFor, shelfOf } from './rules';
import { ROOM } from '../test/room';

const PLAYERS = 12;

interface Player {
  /** Tasks right at the first try, of ten. */
  sure: number;
  skills: readonly SkillId[];
  /** The games that are played. Left out: all of them. */
  plays?: readonly string[];
  /** Which part is bought next. */
  wants: 'cheapest' | 'dearest' | 'any';
  /** Has practised first, and bought one part, so that the next prices follow what is open. */
  practised?: boolean;
  /** Skills an adult has turned on. */
  on?: readonly SkillId[];
}

/** Progress after 300 problems, for a few different players. It is slow to make, so they share it. */
const practised = Array.from({ length: 4 }, (_, seed) => {
  const progress = createProgress(null);
  for (let i = 0; i < 300; i += 1) {
    progress.solveTask(progress.chooseProblems(SKILL_IDS, 1, `${seed} ${i}`).map((problem) => ({ problem, how: i % 5 > 0 ? 'alone' : 'helped' })));
  }
  progress.buyPart({ vehicle: 'tugboat', part: 'engine', price: progress.store.getState().kroner });
  return progress.exportFile();
});

/** Plays the games until every vehicle is built and launched. Gives what was solved for each part of each of them. */
function build(seed: number, { sure, skills, plays, wants, practised: ready, on = [] }: Player): Task[][][] {
  const rng = createRng(`player ${seed}`);
  const progress = createProgress(null);
  /** The tasks left in the level that is begun, and how many levels are begun, for each game. */
  const begun: Record<string, { left: Task[]; level: number }> = {};
  const playable = simulated.filter((game) => game.skills.some((id) => skills.includes(id)) && (plays?.includes(game.slug) ?? true));
  /** The next task in any game. */
  const solve = (): Task => {
    const { slug, skills: used, levels, paid, tasks } = rng.pick(playable);
    const game = (begun[slug] ??= { left: [], level: ready ? 5 : 0 });
    const some = (only: readonly SkillId[] = used) => only.filter((id) => skills.includes(id));
    const host = {
      chooseProblems: (count: number, only?: readonly SkillId[]) => progress.chooseProblems(some(only), count, `${seed} ${rng.next()}`),
      choosePractice: (count: number, only?: readonly SkillId[]) => progress.choosePractice(some(only), count, `${seed} ${rng.next()}`),
    };
    if (game.left.length === 0) {
      game.level = Math.min(levels, game.level + 1);
      game.left = tasks(host, game.level, rng);
    }
    const task = game.left.shift()!;
    const how = rng.chance(sure / 10) ? 'alone' : 'helped';
    progress.solveTask(task.problems.map((problem) => ({ problem, how })), paid);
    return task;
  };
  if (ready) progress.importFile(practised[seed % practised.length]!);
  progress.switchSkills(on, true);
  const all: Task[][][] = [];
  let parts: Task[][] = [];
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
    const solved: Task[] = [];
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
const players: [string, Player, [least: number, most: number]][] = [
  ['new, plays everything', { sure: 8, skills: SKILL_IDS, wants: 'any' }, [50, 140]],
  ['new, takes the dearest part', { sure: 5, skills: SKILL_IDS, wants: 'dearest' }, [50, 190]],
  ['new, plays three games', { sure: 8.5, skills: SKILL_IDS, plays: ['catapult', 'bridge', 'fishing'], wants: 'any' }, [50, 140]],
  ['only ever practises to 20', { sure: 3, skills: TO_20, wants: 'dearest' }, [50, 190]],
  ['has practised 300 problems', { sure: 8, skills: SKILL_IDS, wants: 'any', practised: true }, [60, 150]],
];

describe('a player who only earns from solved problems', () => {
  it.each(players)('%s: always reaches the next part, and finishes', (name, player, [least, most]) => {
    const runs = Array.from({ length: PLAYERS }, (_, seed) => build(seed, player));
    const problems = (tasks: readonly Task[]) => tasks.reduce((sum, task) => sum + task.problems.length, 0);
    let before = 0;
    vehicles.forEach(({ slug }, place) => {
      const built = runs.map((run) => run[place]!);
      const totals = built.map((parts) => problems(parts.flat())).sort((a, b) => a - b);
      const minutes = built.map((parts) => parts.flat().reduce((sum, { seconds }) => sum + seconds, 0) / 60).sort((a, b) => a - b);
      const longest = Math.max(...built.flat().map((tasks) => tasks.length));
      console.log(`${name}, ${slug}: ${totals[0]}–${totals.at(-1)} problems, ${totals[PLAYERS / 2]} in the middle and ${minutes[PLAYERS / 2]!.toFixed(0)} minutes, at most ${longest} tasks for one part`);
      // The first vehicle is quick, so that something is finished soon. It is half as much for one who has practised, too.
      expect(totals[PLAYERS / 2]).toBeGreaterThanOrEqual((place === 0 ? least / 2 : least) / ROOM);
      expect(totals[PLAYERS / 2]).toBeLessThanOrEqual(most * ROOM);
      expect(longest).toBeLessThanOrEqual(30 * ROOM);
      // Every vehicle is at least about as much work as the one before.
      expect(minutes[PLAYERS / 2]!).toBeGreaterThanOrEqual((before * 0.9) / ROOM);
      before = minutes[PLAYERS / 2]!;
      expect(Math.max(...built.flat().map((tasks) => tasks.reduce((sum, { seconds }) => sum + seconds, 0) / 60))).toBeLessThanOrEqual(6 * ROOM);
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
  const runs = Array.from({ length: PLAYERS / 2 }, (_, seed) => build(seed, { sure: 8.5, skills: SKILL_IDS, wants: 'any', on }));
  const minutes = (tasks: readonly Task[]) => tasks.reduce((sum, { seconds }) => sum + seconds, 0) / 60;
  const slowest = Math.max(...runs.flat().map((parts) => minutes(parts.flat())));
  const longest = Math.max(...runs.flat(2).map(minutes));
  console.log(`${name}: at most ${slowest.toFixed(0)} minutes for a vehicle, and ${longest.toFixed(1)} for a part`);
  expect(slowest).toBeLessThanOrEqual(40 * ROOM);
  expect(longest).toBeLessThanOrEqual(5 * ROOM);
});
