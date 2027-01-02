import type { Weather } from '../shift/rules';
import { QUAY } from '../three/harbour/places';
import type { Point } from '../three/shapes';
import type { Press } from './place';

/** Only numbers, so that the first load can read it without anything 3D. */
export interface Spot {
  at: Point;
  /** Where the sign stands, measured from `at`. */
  sign: Point;
  /** So many metres more under the sign, where something in front would hide it. */
  tall?: number;
  /** The box that can be pressed, measured from `at`. */
  press: Press;
  /** The weather that closes it first: what is at sea cannot be used in a storm, and what needs a view not in fog. Left out: as `EXPOSED`. */
  closedBy?: readonly Weather[];
}

/** For a game without a spot of its own. */
export const EXPOSED: readonly Weather[] = ['storm', 'dark'];

/** Where each game stands. What stands there is in the folder of the game, and nothing is seen until the game is there. */
export const SPOTS: Readonly<Record<string, Spot>> = {
  workshop: { at: [0, QUAY, -4], sign: [-6.3, 0, 7.6], press: { size: [10, 9, 20], middle: [0, 4, 0] } },
  catapult: { at: [-9.1, QUAY, -26], sign: [3, 0, 6], press: { size: [5, 7, 11], middle: [0, 3, 1] }, closedBy: ['storm', 'fog'] },
  bridge: { at: [-9, QUAY, 9.5], sign: [1.7, 0, 3.6], press: { size: [23, 5, 6], middle: [-11, 1, 0] }, closedBy: ['storm', 'snow'] },
  rover: { at: [0.5, QUAY, 17], sign: [1.2, 0, 4], press: { size: [6.4, 3, 6.4], middle: [0, 1.4, 0] }, closedBy: ['snow', 'dark'] },
  vault: { at: [15, QUAY, 5.5], sign: [-3.8, 0, 2], press: { size: [5.4, 4.6, 5.4], middle: [0, 2.2, 0] }, closedBy: ['dark'] },
  fishing: { at: [-12.4, 0, -6], sign: [4.6, QUAY, 2.4], press: { size: [4, 5, 9], middle: [0, 2, 0] }, closedBy: ['storm', 'fog'] },
  'snakes-and-ladders': { at: [10.5, QUAY, 17], sign: [0, 0, 4.8], press: { size: [7.4, 1.4, 7.4], middle: [0, 0.6, 0] }, closedBy: ['storm', 'snow'] },

  // Set aside for games that are planned. Nothing is seen here until they come. `press.size` is the room each has around `at`,
  // in metres, and the sign is at its edge. The first three stand in the sea, where y = 0 is the water: the model brings its own
  // ground, also under the sign, up to the height of `sign[1]`.
  /** By the open water, in front of the float where the drone lands. Above 4 m it hides the drone. Its sign is seen over the clock, and that of the mast beside it. */
  sonar: { at: [-20.7, 0, -13.2], sign: [0.9, 0.8, 2.3], tall: 1.5, press: { size: [5, 4, 5], middle: [0, 2, 0] }, closedBy: ['storm', 'snow'] },
  /** The end of a breakwater. A mast may be 9 m, but what is wide must be low: the seaplane lies behind it. */
  signals: { at: [-28.9, 0, -12.2], sign: [0.2, 1.2, 1.8], press: { size: [4, 9, 4], middle: [0, 4.5, 0] }, closedBy: ['storm', 'fog'] },
  /** The ferry quay, beside the unfinished bridge. Keep it slender above 2 m: the sonar is behind it. */
  clock: { at: [-21.2, 0, 0.9], sign: [0.8, 1, 1.8], press: { size: [4, 6, 4], middle: [0, 3, 0] }, closedBy: ['fog', 'snow'] },
  /** At the head of the slip, by the bow of the hull. Above 2.4 m it hides the hull. */
  plates: { at: [-2.6, QUAY, 11.4], sign: [3.1, 0, -0.6], press: { size: [3.8, 2.4, 3.6], middle: [0, 1.2, 0] }, closedBy: ['dark'] },
  /** Beside the containers. A string of lights hangs 5.8 m above its right corner at the back. */
  stack: { at: [18.4, QUAY, 17], sign: [-2.6, 0, 2.4], press: { size: [5, 4.5, 5], middle: [0, 2.2, 0] }, closedBy: ['storm', 'dark'] },
};
