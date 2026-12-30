import type { Drive, Helm } from '../vehicles/contract';
import { kept } from './floating';
import type { Hull } from './floating';
import type { Round } from './world';

/** Seconds in one step of the movement, the same on every device. */
export const STEP = 1 / 60;

/** A vehicle that is out. It is changed in place, many times a second. */
export interface Trip {
  hull: Hull;
  time: number;
  /** Time that has passed but is not used, less than a step. */
  rest: number;
}

export const newTrip = (hull: Hull): Trip => ({ hull, time: 0, rest: 0 });

/** Lets `seconds` pass, in whole steps. Gives how hard it hit something, in metres per second. */
export function advance(trip: Trip, drive: Drive, helm: Helm, there: readonly Round[], seconds: number): number {
  trip.rest += seconds;
  let hardest = 0;
  // A little less than a step is a step: 1/30 is not quite two times 1/60.
  while (trip.rest >= STEP - 1e-9) {
    trip.rest -= STEP;
    trip.time += STEP;
    const { hull, bump } = kept(drive.step(trip.hull, helm, STEP), drive.shape, there);
    trip.hull = hull;
    hardest = Math.max(hardest, bump);
  }
  return hardest;
}
