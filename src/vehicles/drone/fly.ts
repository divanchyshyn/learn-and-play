import { along, glide } from '../../driving/floating';
import type { Hull, HullShape } from '../../driving/floating';
import { hasLanded } from '../../driving/trip';
import type { Level, Trip } from '../../driving/trip';
import type { Pose } from '../../three/harbour/places';
import type { Drive, Helm } from '../contract';

/** How the drone flies: it holds its place and its height by itself, and turns where it stands. */
export const shape: HullShape = { fenders: [{ ahead: 0, radius: 5 }], drag: { along: 0.75, across: 1.1, spin: 3 }, mass: 1 };

/** Metres a second forwards, and up and down. */
export const TOP_SPEED = 14;
const CLIMBS = 6;
/** Degrees a second. */
const TURN = (62 * Math.PI) / 180;
const BACK = 0.5;
/** It lifts itself this high off the ground before it goes anywhere. */
const CLEAR = 1.6;

export function fly(hull: Hull, { throttle, turn }: Helm, seconds: number, { y, floor, needs = 0 }: Level): Hull {
  const free = Math.min(1, (y - floor) / (CLEAR * 0.6));
  // First up, and then over what is ahead.
  const room = Math.max(0, Math.min(1, 1 - (needs - y) / 6));
  const power = (throttle < 0 ? throttle * BACK : throttle) * free * room;
  // On the ground its skids hold it.
  const drag = free > 0.1 ? shape.drag : { along: 6, across: 6, spin: 6 };
  return glide(hull, { ...shape, drag }, power * TOP_SPEED * shape.drag.along, -turn * TURN * shape.drag.spin * free, seconds);
}

export function rise(level: Level, _: Hull, { throttle, lift = 0 }: Helm, seconds: number): Level {
  const leaves = throttle !== 0 && lift >= 0 && level.y - level.floor < CLEAR ? 2.4 : -Infinity;
  // It lands softly.
  const down = Math.max(1, Math.min(CLIMBS, (level.y - level.floor) * 1.3));
  const { needs = 0 } = level;
  const over = throttle !== 0 && level.y < needs ? Math.min(CLIMBS, (needs - level.y) * 2) : -Infinity;
  const goal = Math.max(lift < 0 ? lift * down : lift * CLIMBS, leaves, over);
  const vy = level.vy + (goal - level.vy) * (1 - Math.exp(-3.2 * seconds));
  return { ...level, vy, y: level.y + vy * seconds };
}

const HIGHEST = 200;
/** So high that nothing in the fjord is in the way. */
const CRUISES = 46;
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The autopilot: up, straight home, and down on the float. */
export function alone({ hull, level, home }: Trip): Helm {
  const [dx, dz] = [home.x - hull.x, home.z - hull.z];
  const far = Math.hypot(dx, dz);
  const speed = along(hull);
  if (far < 1.2) return { turn: 0, throttle: hasLanded({ level }) ? 0 : Math.max(-1, Math.min(1, -speed / 4)), lift: -1 };
  const off = turnTo(hull.heading, Math.atan2(dx, dz));
  const turn = Math.max(-1, Math.min(1, -off * 2));
  // Over land it does not come down before it is on its way.
  const least = Math.max(CRUISES, (level.needs ?? 0) + 2);
  const lift = far > 14 ? Math.max(-1, Math.min(1, (least - level.y) * 0.5)) : 0;
  // Close by it stays high until it is right above.
  const ready = far < 14 || level.y > CRUISES - 3;
  const goal = Math.abs(off) < 0.5 && ready ? Math.min(TOP_SPEED, far * 0.5) : 0;
  return { turn, throttle: Math.max(-1, Math.min(1, (goal + (goal - speed) * 1.5) / TOP_SPEED)), lift };
}

/** It leans the way it goes, and into a turn. */
export function lies(hull: Hull, time: number, calm: boolean, level: Level): Pose {
  const speed = along(hull);
  const free = Math.min(1, (level.y - level.floor) / 2);
  const sways = calm ? 0 : free;
  return {
    position: [hull.x, level.y + sways * Math.sin(time * 1.3) * 0.08, hull.z],
    heading: (hull.heading * 180) / Math.PI,
    tilt: -0.24 * (speed / TOP_SPEED) * free + sways * Math.sin(time * 1.7) * 0.008,
    roll: -hull.spin * speed * 0.018 + sways * Math.sin(time * 1.1) * 0.012,
  };
}

export const drive: Drive = {
  shape, step: fly, pose: lies, topSpeed: TOP_SPEED, view: { back: 24, up: 9, ahead: 7 },
  flies: { rise, alone, least: 1.2, most: HIGHEST, climbs: 0.45, land: 'stops' },
};
