import { across, along, glide } from '../../driving/floating';
import type { Hull, HullShape } from '../../driving/floating';
import type { Level } from '../../driving/trip';
import type { Pose } from '../../three/harbour/places';
import type { Drive, Helm } from '../contract';
import { WATERLINE } from './parts';

/** How the submarine handles: a slow boat that also goes down, and stays at the depth where it is let go. */
export const shape: HullShape = { fenders: [{ ahead: -3.2, radius: 2.2 }, { ahead: 0, radius: 2.4 }, { ahead: 3.2, radius: 2.2 }], drag: { along: 0.5, across: 1.5, spin: 1.6 }, mass: 3 };

/** Metres a second, and down or up. */
export const TOP_SPEED = 7;
const DIVES = 2.4;
/** Radians a second at full rudder. */
const TURN = (26 * Math.PI) / 180;

function sail(hull: Hull, { throttle, turn }: Helm, seconds: number): Hull {
  const power = throttle < 0 ? throttle * 0.5 : throttle;
  // Water has to pass the rudders, from its own speed or from the propeller.
  const flow = Math.max(-1, Math.min(1, along(hull) / 4 + power * 0.4));
  return glide(hull, shape, power * TOP_SPEED * shape.drag.along, -turn * flow * TURN * shape.drag.spin, seconds);
}

export function rise(level: Level, _: Hull, { lift = 0 }: Helm, seconds: number): Level {
  // Close to the surface it floats the last bit up, unless it is told to dive.
  const goal = lift === 0 && level.y > -0.6 ? 0.5 : lift * DIVES;
  const vy = level.vy + (goal - level.vy) * (1 - Math.exp(-1.6 * seconds));
  return level.y >= 0 && vy > 0 ? { ...level, y: 0, vy: 0 } : { ...level, vy, y: level.y + vy * seconds };
}

export function lies(hull: Hull, time: number, calm: boolean, { y, vy }: Level): Pose {
  const wave = calm ? 0 : Math.exp(Math.min(0, y) / 2);
  const speed = along(hull);
  return {
    position: [hull.x, y - WATERLINE + wave * Math.sin(time * 0.75) * 0.05, hull.z],
    heading: (hull.heading * 180) / Math.PI,
    tilt: Math.atan2(vy, 9 + Math.abs(speed)) * (speed < -0.5 ? -0.6 : 0.9) + wave * Math.sin(time * 0.9 + 0.4) * 0.008,
    roll: -hull.spin * 0.16 + across(hull) * 0.01 + wave * Math.sin(time * 1.05) * 0.014,
  };
}

export const drive: Drive = {
  shape, step: sail, pose: lies, topSpeed: TOP_SPEED, view: { back: 16.5, up: 5.2, ahead: 6 }, wake: { stern: -4.6, wide: 1.1 },
  // Without power it stays at its depth, so that the player can go on looking.
  flies: { rise, alone: () => ({ turn: 0, throttle: 0 }), least: -30, most: 0, climbs: 0.3, keel: 3.1, tall: 3.9 },
};
