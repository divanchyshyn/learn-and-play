import type { GameProps } from '../games/contract';
import type { Practice, Problem, Rng } from '../maths';

/** One task as a game gives it, for the simulated players. */
export interface Task {
  /** What the game hands to `solveTask` when it is solved. */
  problems: readonly Practice[];
  /**
   * About how long it takes a person who thinks, put together from `TAKES`. An assumption and not a measurement. One who is new
   * and one who has practised take equally long, because the numbers grow with the player.
   */
  seconds: number;
  /** The numbers to choose among, if there are any. */
  offered: readonly number[];
  /** The chance that one who only clicks is right at the first try, and at the second when the first was wrong. */
  blind: readonly [first: number, second: number];
}

export interface Simulation {
  /** The tasks of one level, made and solved by the game's own rules. */
  tasks: (game: Pick<GameProps, 'chooseProblems' | 'choosePractice'>, level: number, rng: Rng) => Task[];
  /** The game still lets a player try until it is right. Take it away when it has two tries. */
  endless?: true;
}

/**
 * Seconds for what one who thinks does, the same yardstick for every game, so that they can be compared. Change a number here
 * only when it is wrong for a person, never to come within a limit.
 */
export const TAKES = {
  /** Reading the question, or seeing what is asked for. */
  question: 4,
  /** One sum within 20, one with two digits or from the tables, and one with three digits. */
  small: 5,
  large: 9,
  hundreds: 12,
  /** Seeing one more thing: a plate, a flag, a container that is counted. */
  look: 1,
  /** Finding out where one thing goes, and putting it there. */
  place: 2.5,
  /** One press, such as a wheel that is set or the key that gives the answer. */
  press: 1,
  /** The picture that follows an answer, and on to the next task. */
  picture: 4,
} as const;

/** Seconds to work out one problem. */
export function sumTakes({ a, b, c }: Pick<Problem, 'a' | 'b' | 'c'>): number {
  const largest = Math.max(a, b, c);
  return largest <= 20 ? TAKES.small : largest <= 100 ? TAKES.large : TAKES.hundreds;
}
/** Seconds to work out all of these. */
export const sumsTake = (problems: readonly Pick<Problem, 'a' | 'b' | 'c'>[]): number => problems.reduce((sum, problem) => sum + sumTakes(problem), 0);

/** Says how a game is played. It is the default export of `src/games/<slug>/simulate.ts`, which only tests load. */
export const defineSimulation = (simulation: Simulation): Simulation => simulation;

/** Every way to take some of so many things. */
export const someOf = (count: number): number[][] =>
  Array.from({ length: 2 ** count }, (_, bits) => Array.from({ length: count }, (_, i) => i).filter((i) => bits & (1 << i)));

/** The chances of one who picks one of `all` ways, where `right` of them are right, and another one the next time. */
export const blindly = (right: number, all: number): Task['blind'] => [right / all, Math.min(1, right / Math.max(1, all - 1))];
