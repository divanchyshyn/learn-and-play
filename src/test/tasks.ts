import type { Problem, Rng, SkillId } from '../maths';
import * as bridge from '../games/bridge/rules';
import * as catapult from '../games/catapult/rules';
import * as fishing from '../games/fishing/rules';
import * as rover from '../games/rover/rules';
import * as snakes from '../games/snakes-and-ladders/rules';
import * as vault from '../games/vault/rules';

/** A solved task: the problems a game hands in, and about how long a person takes. */
export interface Task {
  problems: readonly Problem[];
  seconds: number;
}
export type Choose = (count: number, skills?: readonly SkillId[]) => readonly Problem[];

/** Every way to take some of so many things. */
const someOf = (count: number): number[][] =>
  Array.from({ length: 2 ** count }, (_, bits) => Array.from({ length: count }, (_, i) => i).filter((i) => bits & (1 << i)));

/**
 * How each game is solved, by its own rules. The seconds are assumptions, not
 * measurements: looking, thinking and trying, the picture that follows, and some
 * mistakes. A person who is new and one who has practised take equally long,
 * because the numbers grow with the player.
 */
export const TASKS: Readonly<Record<string, (choose: Choose, level: number, rng: Rng) => Task[]>> = {
  // One number is worked out, wound in and shot.
  catapult: (choose) => catapult.shotsFor(choose).map(({ problem }) => ({ problems: [problem], seconds: 15 })),

  // Beams are looked through and lifted, and a lorry drives over.
  bridge: (choose, level, rng) => bridge.bridgesFor(choose, level, rng).map((made) => {
    const choice: bridge.Choice = made.kind === 'mixed'
      ? { beams: someOf(made.stock.length).find((beams) => beams.length > 0 && bridge.build(made, { beams }).off === 0)! }
      : made.kind === 'equal'
        ? made.stock.map((length) => ({ length, count: made.gap / length })).find(({ count }) => Number.isInteger(count) && count <= bridge.MOST_EQUAL)!
        : { length: made.each, count: made.weight / made.each };
    const problems = bridge.problemsIn(made, choice);
    return { problems, seconds: 14 + 6 * problems.length };
  }),

  // Every tile is worked out, and more than one way is tried.
  rover: (choose, level, rng) => rover.yardsFor(choose, level, rng).map((yard) => {
    const right = rover.allPaths(yard).map((path) => rover.drive(yard, path)).filter(({ arrived, off }) => arrived && off === 0);
    const { problems } = rng.pick(right);
    return { problems, seconds: 15 + 7 * problems.length };
  }),

  // Clues are read together, and a door with three dials takes much longer.
  vault: (choose, level, rng) => vault.vaultsFor(choose, level, rng).map(({ code, clues, problems }) => ({ problems, seconds: clues.length === 1 ? 25 : code.length === 2 ? 30 : 50 })),

  // Two dice are weighed against the ladders, the crawler drives, and then it is the other one's turn.
  'snakes-and-ladders': (choose, _level, rng) => {
    const board = snakes.makeBoard(snakes.openNumbers((count, only) => choose(count, only)), rng);
    const turns: Task[] = [];
    for (let at = 1; at !== board.size;) {
      const dice = snakes.roll(board, rng);
      const way = snakes.wayOf(board, at, dice, snakes.opponentUse(board, at, dice, 0.7, rng))!;
      turns.push({ problems: snakes.problemsIn(way), seconds: 20 });
      at = snakes.landsAt(board, way.stops.at(-1)!);
    }
    return turns;
  },

  // The fish are looked through, caught and hoisted.
  fishing: (choose, level, rng) => fishing.ordersFor(choose, level, rng).map((order) => {
    const right = someOf(order.fish.length).filter((caught) => fishing.deliver(order, caught).kind === 'right');
    const problems = fishing.problemsIn(order, rng.pick(right));
    return { problems, seconds: 14 + 6 * problems.length };
  }),
};
