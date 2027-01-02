import type { ComponentType } from 'react';
import type { Text } from '../language';
import type { Practice, Problem, SkillId, Solved } from '../maths';
import type { Payment } from '../progress';

/**
 * What a game gets from the app. A game needs nothing else to reach the player's
 * progress, so a test can render it with plain functions.
 */
export interface GameProps {
  /** The level to play, from 1. It goes up when `finishLevel` is called. */
  level: number;
  /** Problems that suit the player now, for the skills of the game that have equations or for some of them. */
  chooseProblems: (count: number, skills?: readonly SkillId[]) => Problem[];
  /** What to practise now, for any skills of the game. The game makes the tasks itself, from the `fact` of each. */
  choosePractice: (count: number, skills?: readonly SkillId[]) => Practice[];
  /** Call it once when a task has ended, with everything in it and how it went. It pays, and the memory learns from it. */
  solveTask: (solved: readonly Solved[]) => Payment;
  /**
   * Call it when the player presses on to the next task, after `finishLevel` if that was the last one of a level. False means
   * that the app takes over, with a break or another place: then do nothing more.
   */
  nextTask: () => boolean;
  /** Opens the next level. After the last level it does nothing. */
  finishLevel: () => void;
  /** A new seed for `createRng`, for levels the game makes itself. */
  newSeed: () => string;
  /** Goes back to the base. */
  leave: () => void;
}

export interface GameDefinition {
  /** As on the sign outside. */
  title: Text;
  /** One short sentence that says what to do. It can be read aloud. */
  goal: Text;
  /** Lower comes first at the base. */
  order: number;
  /** The skills the game can practise. The player meets those that are open. A skill is part of the app once a game lists it. */
  skills: readonly [SkillId, ...SkillId[]];
  /** How many levels there are. */
  levels: number;
  /** Games with the same mark are nearly the same exercise. At most one of them is offered in a shift. */
  alike?: string;
  /** How many problems in one task are paid for, when the tasks are so small that it should be fewer than usual. */
  paid?: number;
  /** A task pays so many times what its problems are worth, when it takes longer than in the other games, or is done sooner. See `src/games/pay.test.ts`. */
  worth?: number;
  /** Loaded only when the game is opened: `() => import('./Play')`. */
  load: () => Promise<{ default: ComponentType<GameProps> }>;
}

/** Describes a game. It is the default export of `src/games/<slug>/game.ts`. */
export function defineGame(game: GameDefinition): GameDefinition {
  return game;
}
