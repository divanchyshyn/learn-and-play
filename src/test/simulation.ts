import type { GameProps } from '../games/contract';
import type { Practice, Rng } from '../maths';

/** One task as a game gives it, for the simulated players. */
export interface Task {
  /** What the game hands to `solveTask` when it is solved. */
  problems: readonly Practice[];
  /**
   * About how long it takes a person who thinks. An assumption and not a measurement: looking, working it out, and the
   * picture that follows. One who is new and one who has practised take equally long, because the numbers grow with the player.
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

/** Says how a game is played. It is the default export of `src/games/<slug>/simulate.ts`, which only tests load. */
export const defineSimulation = (simulation: Simulation): Simulation => simulation;

/** Every way to take some of so many things. */
export const someOf = (count: number): number[][] =>
  Array.from({ length: 2 ** count }, (_, bits) => Array.from({ length: count }, (_, i) => i).filter((i) => bits & (1 << i)));

/** The chances of one who picks one of `all` ways, where `right` of them are right, and another one the next time. */
export const blindly = (right: number, all: number): Task['blind'] => [right / all, Math.min(1, right / Math.max(1, all - 1))];
