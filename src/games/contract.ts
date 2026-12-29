import type { ComponentType } from 'react';
import type { Text } from '../language';
import type { Problem, SkillId, Solved } from '../maths';
import type { Payment } from '../progress';

/**
 * What a game gets from the app. A game needs nothing else to reach the player's
 * progress, so a test can render it with plain functions.
 */
export interface GameProps {
  /** The level to play, from 1. It goes up when `finishLevel` is called. */
  level: number;
  /** Problems that suit the player now, for the skills of the game or for some of them. */
  chooseProblems: (count: number, skills?: readonly SkillId[]) => Problem[];
  /** Call it when a task is solved, with every problem in it. It pays, and the memory learns from it. */
  solveTask: (solved: readonly Solved[]) => Payment;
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
  /** The skills the game can practise. The player meets those that are open. */
  skills: readonly [SkillId, ...SkillId[]];
  /** How many levels there are. */
  levels: number;
  /** How many problems in one task are paid for, when the tasks are so small that it should be fewer than usual. */
  paid?: number;
  /** Loaded only when the game is opened: `() => import('./Play')`. */
  load: () => Promise<{ default: ComponentType<GameProps> }>;
}

/** Describes a game. It is the default export of `src/games/<slug>/game.ts`. */
export function defineGame(game: GameDefinition): GameDefinition {
  return game;
}
