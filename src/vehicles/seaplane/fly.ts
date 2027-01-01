import { across, along, glide } from '../../driving/floating';
import type { Hull, HullShape } from '../../driving/floating';
import type { Level, Trip } from '../../driving/trip';
import { edge, inland, waterAt } from '../../driving/world';
import type { Pose } from '../../three/harbour/places';
import type { Drive, Helm } from '../contract';
import { WATERLINE } from './parts';

/** How the seaplane handles: a boat until it is fast, and then it flies. It cannot stall, and it holds its height. */
export const shape: HullShape = { fenders: [{ ahead: 0, radius: 6.6 }], drag: { along: 0.3, across: 1.6, spin: 2.2 }, mass: 2 };

/** Metres a second: in the air with full and with little throttle, when it glides, and as a boat. */
export const TOP_SPEED = 25;
const CRUISES = 17;
const GLIDES = 15;
const ON_WATER = 18;
/** Faster than this it can leave the water. */
export const LIFTS_OFF = 13.5;
const CLIMBS = 8;
/** Degrees a second. */
const TURN = { air: (36 * Math.PI) / 180, water: (24 * Math.PI) / 180 } as const;
/** Before the end of the map it turns back by itself, in a circle with this radius, so much sharper than the player does it. */
const CIRCLE = 27;
const TURNS_BACK = 1.75;
/** Metres it moves before it has begun to turn, and before it has to. */
const SOON = 8;
const LATER = 24;
const CLEAR = 13;
/** From here it is never near the mountains. The shore is at least 155 m out. */
const WIDE = 155 - CIRCLE - CLEAR;
/** Higher than this it is in the air. */
const FREE = 0.25;
const flying = ({ y, water = 0 }: Level): boolean => y - water > FREE;

type End = (angle: number) => number;
/** Metres below what it needs that it can still climb in time. Lower than that it stays over the fjord. */
const LAGS = 10;

/** The room there is for a full circle to the left (1) or the right (-1), from a point so far ahead. Below 0 it would get past `end`. */
function room({ x, z, heading }: Hull, side: number, ahead: number, end: End): number {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const [atX, atZ] = [x + sin * ahead + side * cos * CIRCLE, z + cos * ahead - side * sin * CIRCLE];
  // Far from the shore, whatever the angle.
  if (Math.hypot(atX, atZ) < WIDE) return WIDE;
  let least = Infinity;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const [px, pz] = [atX + Math.cos(angle) * CIRCLE, atZ + Math.sin(angle) * CIRCLE];
    least = Math.min(least, end(Math.atan2(-pz, px)) - Math.hypot(px, pz) - CLEAR);
  }
  return least;
}

/** There is still room to turn round if it goes on a little longer. */
const isFree = (hull: Hull, end: End): boolean => Math.max(room(hull, 1, LATER, end), room(hull, -1, LATER, end)) > 0;

/** So far ahead there has to be water on the lake for it to take off: its banks begin to rise there. */
const RUNS_ON = 42;
/** Low over the lake it climbs by itself when its bank or the dam is closer than this. */
const CLEARS = 30;
const isLake = ({ x, z, heading }: Hull, ahead: number): boolean => waterAt(x + Math.sin(heading) * ahead, z + Math.cos(heading) * ahead) > 0;
/** It can take off here, the way it heads. */
const isClear = (hull: Hull, water: number): boolean => (water > 0 ? isLake(hull, RUNS_ON) : isFree(hull, edge));

/** The way it is steered, or the way round when it has to turn back. */
function kept(hull: Hull, turn: number, { y, needs = 0 }: Level): number {
  const end = y > needs - LAGS ? inland : edge;
  if (isFree(hull, end)) return turn;
  // It goes on the way it already turns, unless the other way has more room.
  const side = room(hull, 1, SOON, end) - room(hull, -1, SOON, end) + hull.spin * 40 > 0 ? 1 : -1;
  return -side * TURNS_BACK;
}

export function sail(hull: Hull, { throttle, turn }: Helm, seconds: number, level: Level): Hull {
  const speed = along(hull);
  if (flying(level)) {
    const goal = throttle <= 0 ? GLIDES : CRUISES + ((throttle - 0.45) / 0.55) * (TOP_SPEED - CRUISES);
    const drag = { along: 0, across: 2.4, spin: 2.6 };
    return glide(hull, { ...shape, drag }, (goal - speed) * 0.55, -kept(hull, turn, level) * TURN.air * drag.spin, seconds);
  }
  const power = throttle < 0 ? throttle * 0.15 : throttle;
  const flow = Math.max(-1, Math.min(1, speed / 6 + Math.max(0, power) * 0.4));
  return glide(hull, shape, power * ON_WATER * shape.drag.along, -turn * flow * TURN.water * shape.drag.spin, seconds);
}

export function rise(level: Level, hull: Hull, { throttle, lift = 0 }: Helm, seconds: number): Level {
  const { y, needs = 0, water = 0 } = level;
  let goal: number;
  // It does not leave the water while it heads for the mountains close by.
  if (!flying(level)) goal = lift > 0 && along(hull) > LIFTS_OFF && isClear(hull, water) ? CLIMBS * 0.6 : -1;
  else {
    // Without the engine it glides down, however the lever stands.
    goal = throttle <= 0 ? -2.4 + Math.min(0, lift) * 4 + Math.max(0, lift) : lift * CLIMBS;
    if (y < needs) goal = Math.max(goal, Math.min(CLIMBS * 1.6, (needs - y) * 3));
    if (water > 0 && y - water < 9 && !isLake(hull, CLEARS)) goal = Math.max(goal, CLIMBS);
    // It meets the water softly.
    goal = Math.max(goal, -(0.6 + (y - water) * 0.5));
  }
  const vy = level.vy + (goal - level.vy) * (1 - Math.exp(-2.6 * seconds));
  return { ...level, vy, y: y + vy * seconds };
}

export function lies(hull: Hull, time: number, calm: boolean, level: Level): Pose {
  const speed = along(hull);
  const high = level.y - (level.water ?? 0);
  const air = Math.min(1, high / 3);
  const wave = calm ? 0 : 1 - air;
  // On the water it lifts its nose the most just before it planes.
  const planes = 0.075 * Math.exp(-(((speed - 7) / 4) ** 2)) * (1 - air);
  const flare = 0.07 * air * Math.exp(-high / 5);
  return {
    position: [hull.x, level.y - WATERLINE + wave * Math.sin(time * 0.75) * 0.05, hull.z],
    heading: (hull.heading * 180) / Math.PI,
    tilt: planes + flare + Math.atan2(level.vy, Math.max(speed, 12)) * 0.75 * air + wave * Math.sin(time * 1.1) * 0.006,
    roll: Math.max(-0.6, Math.min(0.6, -hull.spin * (0.85 * air - 0.05 * (1 - air)) - across(hull) * 0.01 * air)) + wave * Math.sin(time * 0.9) * 0.01,
  };
}

/** Around here there is nothing in the way of coming down in a circle, so wide. */
const OPEN = { x: -45, z: 122, near: 45, wide: 27 } as const;
/** Without petrol it glides straight on. When something is in the way it turns out over the fjord, and circles down there. */
export function alone({ hull, level: { y, needs = 0, water = 0 } }: Trip): Helm {
  const [dx, dz] = [OPEN.x - hull.x, OPEN.z - hull.z];
  const far = Math.hypot(dx, dz);
  const lift = y > 40 ? -1 : 0;
  if (y - water <= FREE || (needs <= 0 && far > OPEN.near)) return { turn: 0, throttle: 0, lift };
  // Towards the side of the circle, and along it when it is there.
  const beside = far > OPEN.wide ? Math.asin(OPEN.wide / far) : Math.PI / 2 + (1 - far / OPEN.wide) * 0.8;
  const off = Math.atan2(dx, dz) - beside - hull.heading;
  return { turn: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(off), Math.cos(off)) * 2)), throttle: 0, lift };
}

export const drive: Drive = {
  shape, step: sail, pose: lies, topSpeed: TOP_SPEED, view: { back: 29, up: 9.5, ahead: 12 }, wake: { stern: -3.4, wide: 2 },
  flies: { rise, alone, least: 0, most: 200, climbs: 0.3, floats: true, land: 'passes', looks: { metres: 150, slope: 0.3 } },
};
