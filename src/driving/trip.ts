import type { Drive, Helm } from '../vehicles/contract';
import { ADRIFT, BARGE, drift } from './barge';
import { kept, parted, roundsOf } from './floating';
import type { Hull } from './floating';
import { burnt } from './rules';
import { placeAt } from './world';
import type { Place, Round } from './world';

/** Seconds in one step of the movement, the same on every device. */
export const STEP = 1 / 60;

/** A vehicle that is out. It is changed in place, many times a second. */
export interface Trip {
  hull: Hull;
  barge: Hull;
  time: number;
  /** Time that has passed but is not used, less than a step. */
  rest: number;
  /** Millilitres that are used, and not yet taken from the saved tank. */
  burnt: number;
}

/** Metres between the middles of two hulls that cannot touch. */
const REACH = 26;
const isAdrift = ({ vx, vz, spin }: Hull): boolean => Math.hypot(vx, vz) > 0.002 || Math.abs(spin) > 0.0005;

export const newTrip = (hull: Hull): Trip => ({ hull, barge: ADRIFT, time: 0, rest: 0, burnt: 0 });

export interface Passed {
  /** How hard it hit something, in metres per second. */
  bump: number;
  /** Where it is, or what it touched. */
  place: Place | null;
}

/** Lets `seconds` pass, in whole steps. Without fuel the engine does nothing, and it drifts. */
export function advance(trip: Trip, drive: Drive, helm: Helm, there: readonly Round[], seconds: number, fuel = Infinity): Passed {
  trip.rest += seconds;
  let bump = 0;
  let touched = false;
  // A little less than a step is a step: 1/30 is not quite two times 1/60.
  while (trip.rest >= STEP - 1e-9) {
    trip.rest -= STEP;
    trip.time += STEP;
    const throttle = trip.burnt < fuel ? helm.throttle : 0;
    trip.burnt = Math.min(fuel, trip.burnt + burnt(throttle, STEP));
    let hull = drive.step(trip.hull, { ...helm, throttle }, STEP);
    let around = there;
    if (isAdrift(trip.barge)) trip.barge = kept(drift(trip.barge, STEP), BARGE, there).hull;
    if (Math.hypot(hull.x - trip.barge.x, hull.z - trip.barge.z) < REACH) {
      const met = parted(hull, drive.shape, trip.barge, BARGE);
      touched ||= met.bump > 0;
      bump = Math.max(bump, met.bump);
      hull = met.a;
      trip.barge = kept(met.b, BARGE, there).hull;
      // When the barge can go no further, neither can what pushes it.
      around = [...there, ...roundsOf(trip.barge, BARGE)];
    }
    const own = kept(hull, drive.shape, around);
    trip.hull = own.hull;
    bump = Math.max(bump, own.bump);
  }
  return { bump, place: touched ? 'barge' : placeAt(trip.hull.x, trip.hull.z) };
}

/** Back at its berth, with a barge that is not in the way there. */
export function towHome(trip: Trip, berth: Hull): void {
  trip.hull = berth;
  if (Math.hypot(trip.barge.x - berth.x, trip.barge.z - berth.z) < 30) trip.barge = ADRIFT;
}
