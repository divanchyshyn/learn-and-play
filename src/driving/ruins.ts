import type { Hull, HullShape } from './floating';
import { bedAt } from './bed';
import { SUNK } from './world';
import type { Round } from './world';

/** What stands on the bed of the fjord and is in the way down there: the old fortress and the ship. Only numbers; `fortress.ts` and `ship.ts` draw them. */

/**
 * The fortress as seen from above, in its own directions: a square with a tower in each corner. The gate is in the
 * side towards −z, wide and high enough to sail through. Heights are above the bed.
 */
export const FORT = {
  half: 19, thick: 2.2, high: 7.2,
  gate: { wide: 5, spring: 5, pier: 9.6, deep: 5, high: 13.4 },
  towers: [{ x: -19, z: -19, high: 11.5 }, { x: 19, z: -19, high: 8.5 }, { x: 19, z: 19, high: 13 }, { x: -19, z: 19, high: 4.4 }],
  tower: 4,
  /** The stairs up to the wall, along the side towards −x: from the bed at the first z to the top at the last. */
  stairs: { x: -16.9, wide: 2, from: 9, to: -5 },
  /** Columns that carried a roof, along the side towards +x. */
  columns: { x: 14.6, z: [-9, -4.5, 0, 4.5, 9], tall: [5.2, 5.2, 2.1, 5.2, 1.2] },
} as const;

export type Side = 'gate' | 'right' | 'back' | 'left';
export const SIDES: readonly Side[] = ['gate', 'right', 'back', 'left'];
/** So many metres along a side, from the one corner to the other: where that is. */
export function onSide(side: Side, along: number): readonly [x: number, z: number] {
  const { half } = FORT;
  return side === 'gate' ? [along, -half] : side === 'back' ? [along, half] : side === 'right' ? [half, along] : [-half, along];
}
/** How much is left of the wall there. Its back has fallen down in the middle, and the rest has lost stones. */
export function wallHigh(side: Side, along: number): number {
  const worn = 0.9 * Math.sin(along * 0.7 + side.length * 2) * Math.sin(along * 0.31 + side.length) + 0.4 * Math.sin(along * 1.9 + side.length);
  const whole = FORT.high + worn;
  if (side !== 'back') return whole;
  const fallen = Math.min(1, Math.max(0, (Math.abs(along + 2) - 4) / 5));
  return 1.1 + (whole - 1.1) * fallen ** 0.8;
}

/** The ship broke in two. Each half lies by itself: where its middle is along the ship, how it is turned, and how it leans. */
export const SHIP = {
  aft: { x: -13.5, z: 0, turn: 0, lean: 0.2, pitch: 0.05 },
  fore: { x: 12.5, z: 1.5, turn: 0.2, lean: -0.26, pitch: -0.07 },
} as const;

/** A thing in the way, in the directions of its site: heights above the bed there. */
interface Stands { x: number; z: number; radius: number; top: number; foot?: number }

const fortress: readonly Stands[] = (() => {
  const { half, high, gate, towers, tower, stairs, columns } = FORT;
  const all: Stands[] = towers.map(({ x, z, high: top }) => ({ x, z, radius: tower + 0.3, top: top + 0.8 }));
  for (const side of SIDES) {
    for (let along = -half + 3; along <= half - 3; along += 1.5) {
      if (side === 'gate' && Math.abs(along) < gate.pier) continue;
      const [x, z] = onSide(side, along);
      all.push({ x, z, radius: 1.5, top: wallHigh(side, along) + 0.3 });
    }
  }
  for (const deep of [-1.6, 0, 1.6]) {
    for (const side of [-1, 1]) all.push({ x: side * (gate.wide + 2.4), z: -half + deep, radius: 2.4, top: gate.high + 1 });
    for (let x = -4; x <= 4; x += 2) all.push({ x, z: -half + deep, radius: 1.5, foot: gate.spring + gate.wide - 0.2, top: gate.high + 1 });
  }
  for (let z = stairs.to; z <= stairs.from; z += 1.4) all.push({ x: stairs.x, z, radius: 1.2, top: high * ((stairs.from - z) / (stairs.from - stairs.to)) + 0.2 });
  // Behind the columns there is no room, so they and the wall are one.
  for (let z = -10.5; z <= 10.5; z += 1.5) all.push({ x: columns.x + 0.4, z, radius: 1.7, top: 5.6 });
  return all;
})();

const ship: readonly Stands[] = (() => {
  const half = ({ x, z, turn }: { x: number; z: number; turn: number }, rounds: readonly (readonly [along: number, aside: number, radius: number, top: number])[]): Stands[] =>
    rounds.map(([along, aside, radius, top]) => ({ x: x + Math.cos(turn) * along + Math.sin(turn) * aside, z: z - Math.sin(turn) * along + Math.cos(turn) * aside, radius, top }));
  return [
    ...half(SHIP.aft, [[-6.2, 0, 3.9, 9.6], [-3.5, 0, 4.2, 9.4], [0, 0, 4.4, 6.8], [3, 0, 4.4, 6.6], [4.6, 0, 4, 6.4], [-1, 2.2, 0.7, 14]]),
    ...half(SHIP.fore, [[-4.6, 0, 4, 6.4], [-2, 0, 4.4, 6.6], [1, 0, 4.3, 7], [4, 0, 3.4, 7.8], [6.8, 0, 2.2, 8.4], [9.5, 0, 1, 10.4], [0.5, -1.8, 0.7, 10.4]]),
  ];
})();

/** In the fjord, with heights above the sea. */
const placedAt = ({ x, z, heading }: { x: number; z: number; heading: number }, stands: readonly Stands[]): Round[] => {
  const bed = bedAt(x, z);
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return stands.map((one) => ({ x: x + one.x * cos + one.z * sin, z: z - one.x * sin + one.z * cos, radius: one.radius, top: bed + one.top, ...(one.foot === undefined ? {} : { foot: bed + one.foot }) }));
};
/** Metres from the middle of a site to the outermost of what stands there, and the vehicle beside it. */
const REACH = 42;
const SITES = [{ at: SUNK.fortress, rounds: placedAt(SUNK.fortress, fortress) }, { at: SUNK.ship, rounds: placedAt(SUNK.ship, ship) }];
/** From the middle of the vehicle to its ends, and what it moves and is pushed in one step. */
const ARM = 8;
const near = (x: number, z: number): readonly Round[] =>
  SITES.find(({ at }) => Math.hypot(x - at.x, z - at.z) < REACH)?.rounds.filter((one) => Math.abs(x - one.x) < one.radius + ARM && Math.abs(z - one.z) < one.radius + ARM) ?? [];

/** What dives: how far below its height it needs room, and how far above. */
export interface Room { keel: number; tall: number }
/** It is lifted over an edge that is no higher than this, and pressed under one that is no lower. */
const EASES = 0.6;
const isOver = ({ top }: Round, y: number, { keel }: Room): boolean => y >= top! + keel - EASES;
const isUnder = ({ foot }: Round, y: number, { tall }: Room): boolean => foot !== undefined && y <= foot - tall + EASES;

/** What is beside it at this depth, and not below it or above it. */
export const wallsAt = (x: number, z: number, y: number, room: Room): Round[] => near(x, z).filter((one) => !isOver(one, y, room) && !isUnder(one, y, room));

/** The lowest and the highest it can be where it is now, because of what is right below it and above it. */
export function between(hull: Hull, { fenders }: HullShape, y: number, room: Room): { floor: number; roof: number } {
  let [floor, roof] = [-Infinity, Infinity];
  for (const one of near(hull.x, hull.z)) {
    const [over, under] = [isOver(one, y, room), isUnder(one, y, room)];
    if (!over && !under) continue;
    if (!fenders.some(({ ahead, radius }) => Math.hypot(hull.x + Math.sin(hull.heading) * ahead - one.x, hull.z + Math.cos(hull.heading) * ahead - one.z) < radius + one.radius)) continue;
    if (over) floor = Math.max(floor, one.top! + room.keel);
    else roof = Math.min(roof, one.foot! - room.tall);
  }
  return { floor, roof };
}

/** The way out from under the gate, for what wants up: along the opening, to the nearest side. */
export function wayOut({ x, z }: { x: number; z: number }): { x: number; z: number } {
  const { heading, ...at } = SUNK.fortress;
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const through = (x - at.x) * sin + (z - at.z) * cos + FORT.half;
  const way = through > 0 ? 1 : -1;
  return { x: way * sin, z: way * cos };
}
