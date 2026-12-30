import { along, glide } from '../../driving/floating';
import type { Hull, HullShape } from '../../driving/floating';
import type { Pose } from '../../three/harbour/places';
import type { Drive, Helm } from '../contract';
import { WATERLINE } from './hull';

/** How the tugboat handles: heavy, slow to start and to stop, and it turns on its propeller. */
export const shape: HullShape = {
  fenders: [{ ahead: 5.6, radius: 2.7 }, { ahead: 0.4, radius: 3.5 }, { ahead: -5.2, radius: 3.4 }],
  drag: { along: 0.3, across: 1.5, spin: 1.7 },
  mass: 4,
};

/** Metres per second at full throttle: a little faster than a real one. */
export const TOP_SPEED = 9;
const PUSH = TOP_SPEED * shape.drag.along;
/** It goes slower backwards. */
const BACK = 0.55;
/** Degrees a second at full speed and full rudder. */
const TURN = (24 * Math.PI) / 180;

export function sail(hull: Hull, { throttle, turn }: Helm, seconds: number): Hull {
  const speed = along(hull);
  const power = throttle < 0 ? throttle * BACK : throttle;
  // The rudder needs water that moves past it, and the propeller sends some.
  const flow = Math.max(-1, Math.min(1, speed / 5 + Math.max(0, power) * 0.35));
  return glide(hull, shape, power * PUSH, -turn * flow * TURN * shape.drag.spin, seconds);
}

/** It leans out of a turn, and lifts its bow when it hurries. */
export function lies(hull: Hull, time: number, calm: boolean): Pose {
  const speed = along(hull);
  const wave = calm ? 0 : 1;
  return {
    position: [hull.x, -WATERLINE + wave * Math.sin(time * 0.75) * 0.05, hull.z],
    heading: (hull.heading * 180) / Math.PI,
    tilt: 0.022 * Math.max(0, speed / TOP_SPEED) ** 2 + wave * Math.sin(time * 1.1) * 0.006,
    roll: hull.spin * speed * 0.014 + wave * Math.sin(time * 0.9) * 0.01,
  };
}

export const drive: Drive = { shape, step: sail, pose: lies, topSpeed: TOP_SPEED, view: { back: 37, up: 14, ahead: 12 }, wake: { stern: -8, wide: 3.2 }, hum: 46 };
