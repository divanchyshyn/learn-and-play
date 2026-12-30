import { across, along } from '../../driving/floating';
import type { Hull, HullShape } from '../../driving/floating';
import { hasLanded } from '../../driving/trip';
import type { Level, Trip } from '../../driving/trip';
import { SUMMIT } from '../../driving/world';
import type { Pose } from '../../three/harbour/places';
import type { Drive, Helm } from '../contract';
import { DECK } from './parts';

/**
 * How the rocket flies. The player burns fuel to go up, and points it. Its computer does the rest: it keeps it
 * standing, brakes in time, and lands it on the nearest pad when nobody asks for anything else.
 */
export const shape: HullShape = { fenders: [{ ahead: 0, radius: 3 }], drag: { along: 1.1, across: 1.1, spin: 3 }, mass: 1 };

/** Metres a second sideways, up, and down. */
export const TOP_SPEED = 24;
const CLIMBS = 25;
const FALLS = 26;
/** And when it only falls because nobody burns. */
const COASTS = 16;
/** Metres a second, each second. */
const PUSH = 15;
const GRAVITY = 8;
const BRAKES = 5;
/** Degrees a second. */
const TURN = (55 * Math.PI) / 180;
const BACK = 0.5;
const HIGHEST = 300;
/** It passes this high above everything that it does not land on. */
const CLEAR = 20;

const within = (value: number, least: number, most: number): number => Math.max(least, Math.min(most, value));

/** Its speed goes towards what is asked for, whichever way the nose points. */
export function fly(hull: Hull, { turn, throttle, aside = 0 }: Helm, seconds: number, level: Level): Hull {
  const stands = hasLanded({ level });
  const [sin, cos] = [Math.sin(hull.heading), Math.cos(hull.heading)];
  const [ahead, left] = stands ? [0, 0] : [throttle * TOP_SPEED, aside * TOP_SPEED];
  const soon = 1 - Math.exp(-(stands ? 9 : shape.drag.along) * seconds);
  const vx = hull.vx + (ahead * sin + left * cos - hull.vx) * soon;
  const vz = hull.vz + (ahead * cos - left * sin - hull.vz) * soon;
  const spin = (hull.spin - (stands ? 0 : turn) * TURN * shape.drag.spin * seconds) * Math.exp(-shape.drag.spin * seconds);
  return { x: hull.x + vx * seconds, z: hull.z + vz * seconds, heading: hull.heading + spin * seconds, vx, vz, spin };
}

/** The engine can push it up a lot, but only gravity pulls it down, so it coasts upwards for a while. */
export function rise(level: Level, _: Hull, { lift = 0 }: Helm, seconds: number): Level {
  const goal = lift * (lift > 0 ? CLIMBS : FALLS);
  const change = within((goal - level.vy) / seconds, -GRAVITY, PUSH);
  const vy = level.vy + change * seconds;
  const falls = vy < -3 && change < 0.5;
  const stands = lift <= 0 && hasLanded({ level });
  const thrust = stands || falls ? 0 : Math.max(lift, within((change + GRAVITY) / (PUSH + GRAVITY), 0, 1));
  return { ...level, vy, y: level.y + vy * seconds, thrust };
}

/** The lever that takes it to a height so many metres below, as fast as it can still brake. */
const down = (room: number, most: number, touch: number): number =>
  room < 0 ? Math.min(1, -room * 0.2) : -Math.min(most, Math.min(Math.sqrt(2 * BRAKES * room), room * 1.6) + touch) / FALLS;

export function guides({ hull, level, home }: Trip, { turn, throttle, lift = 0 }: Helm): Helm {
  const { y, needs = CLEAR } = level;
  const falls = lift < 0 ? FALLS : COASTS;
  // First up, and then away.
  const free = (least: number): number => within(1 - (least - y) / 10, 0, 1);
  if (throttle !== 0) {
    const goal = down(y - needs, falls, 0);
    return { turn, throttle: throttle * (throttle < 0 ? BACK : 1) * free(needs), lift: lift > 0 ? Math.max(lift, goal) : goal };
  }
  if (lift > 0) return { turn, throttle: 0, lift };
  if (hasLanded({ level })) return { turn: 0, throttle: 0, lift: -1 };
  const pads = [{ x: home.x, z: home.z, top: DECK }, SUMMIT].map((one) => ({ ...one, far: Math.hypot(one.x - hull.x, one.z - hull.z) }));
  const pad = pads[0]!.far < pads[1]!.far ? pads[0]! : pads[1]!;
  // Down through a funnel that ends at the middle of the pad.
  const least = Math.min(needs, pad.top + Math.max(0, pad.far - 0.5) * 5);
  const speed = (Math.min(20, pad.far * 0.45) / Math.max(pad.far, 0.01)) * free(least);
  const [vx, vz] = [(pad.x - hull.x) * speed, (pad.z - hull.z) * speed];
  const asked = { ...hull, vx, vz };
  return { turn, throttle: along(asked) / TOP_SPEED, aside: across(asked) / TOP_SPEED, lift: down(y - least, falls, 0.7) };
}

/** It leans the way it goes. */
export function lies(hull: Hull, time: number, calm: boolean, level: Level): Pose {
  const free = Math.min(1, (level.y - level.floor) / 3);
  const sways = calm ? 0 : free * 0.006;
  return {
    position: [hull.x, level.y, hull.z],
    heading: (hull.heading * 180) / Math.PI,
    tilt: -0.3 * (along(hull) / TOP_SPEED) * free + sways * Math.sin(time * 1.9),
    roll: -0.3 * (across(hull) / TOP_SPEED) * free + sways * Math.sin(time * 1.4),
  };
}

export const drive: Drive = {
  shape, step: fly, pose: lies, topSpeed: TOP_SPEED, view: { back: 31, up: 11, ahead: 5 },
  flies: { rise, guides, alone: () => ({ turn: 0, throttle: 0 }), least: 0, most: HIGHEST, climbs: 1, over: CLEAR, looks: { metres: 90, slope: 0.8 } },
};
