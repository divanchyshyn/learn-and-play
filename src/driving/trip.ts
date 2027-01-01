import type { Drive, Helm } from '../vehicles/contract';
import { ADRIFT, BARGE, drift } from './barge';
import { bedAt } from './bed';
import { kept, parted, roundsOf } from './floating';
import type { Hull } from './floating';
import { flyOn, isByGeese, newFlock } from './geese';
import type { Flock } from './geese';
import { rockAt } from './ground';
import { belowAt, needsAhead, needsAround } from './overland';
import { burnt } from './rules';
import { between, wallsAt, wayOut } from './ruins';
import { landAt } from '../three/harbour/land';
import { builtAt } from '../three/shore/sites';
import { COURSES, courseAt, newTraffic, roundsOfVessel, sail } from './traffic';
import type { Vessel } from './traffic';
import { isByWhale } from './whale';
import { BALLOON, ceilingAt, floorAt, inland, placeAt, pushOff, waterAt } from './world';
import type { Place, Round } from './world';

/** Seconds in one step of the movement, the same on every device. */
export const STEP = 1 / 60;

/** How high above the sea something is, for what can leave it. */
export interface Level {
  y: number;
  /** Metres a second upwards. */
  vy: number;
  /** What it would land on, straight below. */
  floor: number;
  /** The height of the water it can come down on here: 0 for the sea, and more on the lake in the mountains. */
  water?: number;
  /** So high it has to be here to get over all that is ahead. */
  needs?: number;
  /** How hard its engine works by itself, from 0 to 1, for what balances on it. */
  thrust?: number;
}

/** A vehicle that is out. It is changed in place, many times a second. */
export interface Trip {
  hull: Hull;
  level: Level;
  /** Where it belongs. */
  home: Hull;
  barge: Hull;
  /** The other boats, one for each of `COURSES`. */
  traffic: Vessel[];
  flock: Flock;
  /** They lie still, for those who prefer less movement. */
  calm?: boolean;
  time: number;
  /** Time that has passed but is not used, less than a step. */
  rest: number;
  /** Millilitres that are used, and not yet taken from the saved tank. */
  burnt: number;
  /** How hard it works, from 0 to 1. Null when it has nothing to run on, or stands with its engine off. */
  power: number | null;
}

/** Metres between the middles of two hulls that cannot touch. */
const REACH = 26;
/** The top of the containers on the barge. */
const BARGE_TOP = 7;
/** What cannot stop in the air looks ahead ten times a second, at every so many metres, and passes this high above things. */
const LOOKS = { every: 0.1, step: 14, clear: 6 } as const;
/** How high it has to be now to get over what lies ahead, when it can climb so many metres for each metre forwards. */
function overAll({ x, z, heading, spin, vx, vz }: Hull, metres: number, slope: number, radius: number, there: readonly Round[]): number {
  let needs = 0;
  // Along the bend it is flying in.
  const bend = (spin / Math.max(10, Math.hypot(vx, vz))) * LOOKS.step;
  let [atX, atZ, way] = [x, z, heading];
  for (let far = 0; far <= metres; far += LOOKS.step) {
    if (far > 0) {
      way += bend;
      atX += Math.sin(way) * LOOKS.step;
      atZ += Math.cos(way) * LOOKS.step;
    }
    const top = Math.max(rockAt(atX, atZ), floorAt(atX, atZ, HIGH, radius + 2, there));
    // Where a boat cannot be, it cannot come down on the water either.
    if (top > 0 || pushOff(atX, atZ, radius + 1, there)) needs = Math.max(needs, Math.max(0, top) + LOOKS.clear - Math.max(0, far - LOOKS.step * 2) * slope);
  }
  return needs;
}
/** The same for what goes over everything, whichever way its nose points. It stays this high above the sea too. */
function overLand({ x, z, vx, vz }: Hull, metres: number, slope: number, clear: number, radius: number, there: readonly Round[]): number {
  const speed = Math.hypot(vx, vz);
  let needs = 0;
  for (let far = 0; far <= (speed < 0.5 ? 0 : metres); far += OVER_STEP) {
    const [atX, atZ] = [x + (vx / Math.max(speed, 0.5)) * far, z + (vz / Math.max(speed, 0.5)) * far];
    needs = Math.max(needs, groundAt(atX, atZ, radius + 7, there) + clear - Math.max(0, far - OVER_STEP * 2) * slope);
  }
  return needs;
}
const OVER_STEP = 9;
/** The highest there is here, whatever it is. */
export const groundAt = (x: number, z: number, radius: number, there: readonly Round[]): number => Math.max(0, landAt(x, z), builtAt(x, z, radius), rockAt(x, z), floorAt(x, z, Infinity, radius, there));
/** What goes that high does not fit under the balloon. */
const UNDER_BALLOON: Round = { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius, top: BALLOON.y + BALLOON.tall };
/** Boats further away than this are not looked at. */
const TRAFFIC = 110;
/** Deeper than this it passes under them, and higher than this it is not in their way. */
const [UNDER, OVER] = [-7, 9];
/** The other boats go on, and wait for who is in their way. What is near is returned, as things in the way. */
function traffic(trip: Trip, drive: Drive, seconds: number): Round[] {
  const { hull, level, barge } = trip;
  const near: Round[] = [];
  let inWay: Round[] | null = null;
  for (let i = 0; i < COURSES.length; i += 1) {
    const course = COURSES[i]!;
    if (!trip.calm) {
      inWay ??= level.y > UNDER && level.y < OVER ? roundsOf(barge, BARGE).concat(roundsOf(hull, drive.shape)) : roundsOf(barge, BARGE);
      trip.traffic[i] = sail(course, trip.traffic[i]!, inWay, seconds);
    }
    const { at } = trip.traffic[i]!;
    const { x, z } = courseAt(course, at);
    if (Math.hypot(x - hull.x, z - hull.z) < TRAFFIC) near.push(...roundsOfVessel(course, at));
  }
  return near;
}
/** Nothing right below it or above it. */
const OPEN = { floor: -Infinity, roof: Infinity } as const;
/** How soon it gets speed out from under something, in metres per second each second. */
const SLIDES = 1.6;
/** Higher than anything that stands on the ground, and lower than what hangs in the air. */
const HIGH = 60;

/** It gets up on what is no higher than this above it. */
const WALL = 2.5;
/** Metres above roofs and trees, and how fast it gets there. */
const [HOVERS, RISES] = [0.4, 9];
const isTime = ({ time }: Trip): boolean => Math.floor(time / LOOKS.every) !== Math.floor((time - STEP) / LOOKS.every);

const isAdrift = ({ vx, vz, spin }: Hull): boolean => Math.hypot(vx, vz) > 0.002 || Math.abs(spin) > 0.0005;
const STILL: Helm = { turn: 0, throttle: 0 };

/** `rests` is how high it stands at its berth. */
export const newTrip = (hull: Hull, rests = 0): Trip => ({ hull: { ...hull }, level: { y: rests, vy: 0, floor: rests }, home: { ...hull }, barge: ADRIFT, traffic: newTraffic(), flock: newFlock(), time: 0, rest: 0, burnt: 0, power: null });

/** This close to what is below it, it stands on it. */
export const hasLanded = ({ level: { y, floor } }: Pick<Trip, 'level'>): boolean => y - floor < 0.05;

export interface Passed {
  /** How hard it hit something, in metres per second. */
  bump: number;
  /** Where it is, or what it touched. */
  place: Place | null;
}

/**
 * Lets `seconds` pass, in whole steps. Without fuel the engine does nothing: a boat drifts, and what flies gets itself
 * down by `drive.alone`.
 */
export function advance(trip: Trip, drive: Drive, helm: Helm, there: readonly Round[], seconds: number, fuel = Infinity): Passed {
  trip.rest += seconds;
  let bump = 0;
  let touched = false;
  const { flies } = drive;
  // A little less than a step is a step: 1/30 is not quite two times 1/60.
  while (trip.rest >= STEP - 1e-9) {
    trip.rest -= STEP;
    trip.time += STEP;
    // What burns nothing can be done with an empty tank too.
    const fuelled = trip.burnt < fuel || flies?.burns?.(trip.level, helm) === 0;
    const asked: Helm = fuelled ? helm : flies?.alone(trip) ?? { ...STILL, turn: helm.turn };
    const now = flies?.guides?.(trip, asked) ?? asked;
    const rising = Math.max(0, asked.lift ?? 0) * (flies?.climbs ?? 0);
    const effort = Math.min(1, Math.hypot(asked.throttle, rising));
    if (fuelled) trip.burnt = Math.min(fuel, trip.burnt + burnt(effort, STEP) * (flies?.burns?.(trip.level, asked) ?? 1));
    if (flies?.floats) trip.level.water = waterAt(trip.hull.x, trip.hull.z);
    const water = trip.level.water ?? 0;
    let hull = drive.step(trip.hull, now, STEP, trip.level);
    if (!trip.calm) flyOn(trip.flock, hull, trip.level.y, STEP);
    const boats = traffic(trip, drive, STEP);
    const isDeep = flies?.keel !== undefined && trip.level.y <= UNDER;
    const still = isDeep || boats.length === 0 ? there : there.concat(boats);
    let around = flies?.over ? [...still, UNDER_BALLOON] : still;
    if (isAdrift(trip.barge)) trip.barge = kept(drift(trip.barge, STEP), BARGE, [...there, ...boats]).hull;
    if (Math.hypot(hull.x - trip.barge.x, hull.z - trip.barge.z) < REACH) {
      if (flies) around = [...around, ...roundsOf(trip.barge, BARGE).map((round) => ({ ...round, top: BARGE_TOP }))];
      else {
        const met = parted(hull, drive.shape, trip.barge, BARGE);
        touched ||= met.bump > 0;
        bump = Math.max(bump, met.bump);
        hull = met.a;
        trip.barge = kept(met.b, BARGE, [...there, ...boats]).hull;
        // When the barge can go no further, neither can what pushes it.
        around = [...still, ...roundsOf(trip.barge, BARGE)];
      }
    }
    const room = flies?.keel === undefined ? null : { keel: flies.keel, tall: flies.tall ?? 0 };
    if (room) around = [...around, ...wallsAt(hull.x, hull.z, trip.level.y, room)];
    // On the water it is a boat.
    const y = flies && flies.keel === undefined && !(flies.floats && trip.level.y - water < 1) ? trip.level.y : undefined;
    const own = kept(hull, drive.shape, around, y, y === undefined ? undefined : inland);
    const from = trip.hull;
    trip.hull = own.hull;
    // There is nothing to hit in space, only an end to how far it goes.
    if (trip.level.y < (flies?.space ?? Infinity)) bump = Math.max(bump, own.bump);
    if (flies) {
      const widest = Math.max(...drive.shape.fenders.map(({ radius }) => radius));
      let below = flies.land === 'stops' ? belowAt(trip.hull.x, trip.hull.z, widest, trip.level.y) : null;
      if (below && trip.level.y < Math.max(below.ground, below.stands) - WALL) {
        // It is too low to go there, so it stays where it was.
        bump = Math.max(bump, Math.hypot(trip.hull.vx, trip.hull.vz));
        trip.hull = { ...trip.hull, x: from.x, z: from.z, vx: 0, vz: 0 };
        below = belowAt(from.x, from.z, widest, trip.level.y);
      }
      const { x, z } = trip.hull;
      const { floor: ruin, roof } = room ? between(trip.hull, drive.shape, trip.level.y, room) : OPEN;
      // What dives is among walls as a boat is, at every depth.
      const floor = room ? Math.min(0, Math.max(ruin, bedAt(x, z) + room.keel)) : y === undefined ? flies.least + water : Math.max(flies.least, below?.ground ?? 0, rockAt(x, z), flies.over ? Math.max(landAt(x, z), builtAt(x, z, widest)) : 0, floorAt(x, z, y, widest, around));
      let { needs } = trip.level;
      if (flies.looks && isTime(trip)) {
        const { metres, slope } = flies.looks;
        needs = flies.over ? overLand(trip.hull, metres, slope, flies.over, widest, around) : overAll(trip.hull, metres, slope, widest, around);
        if (flies.land === 'passes') needs = Math.max(needs, needsAround(x, z));
      }
      if (below && isTime(trip)) {
        const { vx, vz, heading } = trip.hull;
        // The way it moves, or else the way it is about to.
        needs = needsAhead(x, z, Math.hypot(vx, vz) > 2 ? Math.atan2(vx, vz) : heading + (now.throttle < 0 ? Math.PI : 0), widest, trip.level.y);
      }
      const next = flies.rise({ ...trip.level, floor, needs }, trip.hull, now, STEP);
      // It cannot come up under a boat.
      if (isDeep && boats.some((one) => Math.hypot(one.x - x, one.z - z) < one.radius + widest + 4)) next.y = Math.min(next.y, UNDER);
      next.y = Math.min(flies.most, flies.over ? Infinity : ceilingAt(x, z, trip.level.y, widest), below?.ceiling ?? Infinity, next.y);
      // It hovers right above what it cannot land on.
      if (below && next.y < below.stands + HOVERS) {
        next.y = Math.max(next.y, Math.min(below.stands + HOVERS, trip.level.y + RISES * STEP));
        next.vy = Math.max(0, next.vy);
      }
      if (next.y > roof) {
        next.y = roof;
        next.vy = 0;
        // It slides out from under the gate, so that it always gets up.
        const out = wayOut(trip.hull);
        trip.hull = { ...trip.hull, vx: trip.hull.vx + out.x * SLIDES * STEP, vz: trip.hull.vz + out.z * SLIDES * STEP };
      }
      if (next.y <= floor) {
        next.y = floor;
        next.vy = Math.max(0, next.vy);
      }
      trip.level = next;
    }
    const rests = effort === 0 && flies && (hasLanded(trip) || flies.keel !== undefined || (flies.floats && !fuelled));
    trip.power = (fuelled || flies) && !rests ? trip.level.thrust ?? effort : null;
  }
  const { hull: { x, z }, level: { y } } = trip;
  // The ferry goes on. The rest is still there afterwards.
  return { bump, place: touched ? 'barge' : isByFerry(trip) ? 'ferry' : isByWhale(x, y, z, whaleTime(trip)) ? 'whale' : isByGeese(trip.flock, x, y, z) ? 'geese' : placeAt(x, z, y) };
}

/** The whale stands still too, for those who prefer less movement. */
export const whaleTime = ({ calm, time }: Trip): number => (calm ? 0 : time);

/** Metres from the ferry to someone who meets it, and how far below or above it that may be. */
const MEETS = { far: 42, below: -22, above: 40 } as const;
function isByFerry({ hull, level, traffic: [ferry] }: Trip): boolean {
  const { x, z } = courseAt(COURSES[0]!, ferry!.at);
  return level.y > MEETS.below && level.y < MEETS.above && Math.hypot(x - hull.x, z - hull.z) < MEETS.far;
}

/** Back at its berth, with a barge that is not in the way there. */
export function towHome(trip: Trip, berth: Hull, rests = 0): void {
  trip.hull = berth;
  trip.level = { y: rests, vy: 0, floor: rests };
  if (Math.hypot(trip.barge.x - berth.x, trip.barge.z - berth.z) < 30) trip.barge = ADRIFT;
}
