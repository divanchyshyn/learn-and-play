import type { BufferGeometry } from 'three';
import { finish } from '../three';
import type { Point } from '../three';

/** What a game puts in the harbour. It is the default export of `src/games/<slug>/place.ts`, and is loaded with the base. */
export interface GamePlace {
  /** What stands there, in one piece, measured from the spot that `places.tsx` has set aside. y = 0 is the ground, or the sea. */
  make: () => BufferGeometry;
  /** Where the sign stands, and the box that can be pressed. Left out: as `places.tsx` says. */
  sign?: Point;
  press?: Press;
}

export interface Press {
  size: Point;
  middle: Point;
}

export const definePlace = (place: GamePlace): GamePlace => place;

/** Paint and metal that the places share. */
export const steel = finish.darkSteel;
export const ochre = finish.painted('#c08a2c', 0.5);
export const white = finish.painted('#dcdcd2', 0.45);
export const red = finish.painted('#a5301e', 0.5);
