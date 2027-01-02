/** What is to be seen at the mast, in the scene and without it. */
import type { Sign } from './rules';

export interface Flag {
  /** Null is a place where nothing flies. */
  sign: Sign | null;
  /** It is wrong: it hangs limp. */
  limp?: boolean;
  /** Where the next flag goes, or the one that is to be changed. */
  here?: boolean;
}

export interface Board {
  /** Null is a board that shows nothing yet. */
  value: number | null;
  /** `set` is a number of the player's, and `dark` one that was wrong: the board goes out. */
  look: 'lit' | 'set' | 'dark';
}

export type View =
  | { kind: 'flags'; flags: readonly Flag[]; /** The help: a bracket round these. */ round?: readonly [number, number] }
  | { kind: 'numbers'; boards: readonly Board[]; /** The help: jumps between the boards, and what stands at the first. */ jumps?: { from: number; label: string } };
