import { across, along } from '../../driving/floating';
import type { Hull, HullShape } from '../../driving/floating';
import { hasLanded } from '../../driving/trip';
import type { Level, Trip } from '../../driving/trip';
import { ORBIT, SPACE, SUMMIT } from '../../driving/world';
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
/** Up to here it flies among the mountains. Above it there is only the way to space. */
const SKY = 300;
/** So far into space it coasts by itself, and there it stays. A little above the station, so that the gauge gets to 400 km. */
const FLOATS = ORBIT + 5;
/** It coasts at least this fast, and nothing there changes its speed more than `EASES` in a second. It brakes more gently on the way in. */
const [DRIFTS, EASES, SETTLES] = [80, 25, 14];
/** Pulled down to this speed it is on its way home, also when the lever is let go. Slower than that, it floats back. */
const LEAVES = 30;
/** With the engine on it gets this fast there, and this far out it ends. */
const [CRUISES, FURTHEST] = [60, ORBIT + 4750];
/** On the way there it goes faster and faster, but burns much more. What it gains in a second it loses many times as fast without fuel, so short bursts save nothing. */
const ROCKETS = 260;
const [GAINS, PULLS, THIRST] = [3, 14, 3];
/** On the way back the air brakes it, down to this height. Then the engine does. */
const AIR_BRAKES = 9;
const DIVES = 320;
const ENGINE_FROM = 650;
/** It passes this high above everything that it does not land on. */
const CLEAR = 20;

const within = (value: number, least: number, most: number): number => Math.max(least, Math.min(most, value));
/** There it floats, and burns only when the engine gives it more speed than it has. `fly.test.ts` checks that it takes nearly a full tank to get there. */
const isInSpace = ({ y }: Level): boolean => y >= SPACE;

const pushes = ({ vy }: Level, lift: number): boolean => lift > 0 && lift * CRUISES > vy - 0.5;

/** How much faster it burns than among the mountains. */
export const burns = (level: Level, { lift = 0, throttle }: Helm): number =>
  isInSpace(level) ? Number(pushes(level, lift) || throttle !== 0) : lift > 0 ? 1 + (THIRST - 1) * within((level.y - SKY) / 200, 0, 1) : 1;

/** How much it glows from the air it falls through, from 0 to 1. There is no air in space. */
export const glows = ({ y, vy }: Level): number =>
  within((-vy - 110) / 130, 0, 1) * within((SPACE * 0.8 - y) / (SPACE * 0.25), 0, 1);

/** In space nothing pulls it back. It coasts up to the station and stays there, or further out where the engine took it, until the lever is pulled down. Then it falls as fast as the air can brake it below. */
function float(level: Level, { lift = 0, throttle }: Helm, seconds: number): Level {
  const { y, vy: was } = level;
  const left = SPACE + FLOATS - y;
  const coasts = left > 0 ? Math.min(Math.max(DRIFTS, was), Math.sqrt(2 * SETTLES * left), left * 0.5) : 0;
  const goal = lift > 0 ? Math.max(coasts, lift * CRUISES) : lift < 0 ? lift * DIVES : was < -LEAVES ? -DIVES : coasts;
  const vy = was + within(goal - was, -EASES * seconds, EASES * seconds);
  return { ...level, vy, y: y + vy * seconds, thrust: Math.max(pushes(level, lift) ? lift : 0, Math.abs(throttle)) };
}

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
export function rise(level: Level, _: Hull, helm: Helm, seconds: number): Level {
  const { lift = 0 } = helm;
  if (isInSpace(level)) return float(level, helm, seconds);
  const isHigh = level.y > SKY;
  const gravity = isHigh ? PULLS : GRAVITY;
  const climbs = lift * CLIMBS;
  // With less than full power it does not get faster up there either.
  const isFast = isHigh && lift > 0 && level.vy >= climbs;
  const goal = lift <= 0 ? lift * FALLS : isFast ? Math.max(climbs, Math.min(ROCKETS, level.vy + (lift ** 2 * (GAINS + gravity) - gravity) * seconds)) : climbs;
  const change = within((goal - level.vy) / seconds, -gravity, PUSH);
  const vy = level.vy + change * seconds;
  const falls = vy < -3 && (change < 0.5 || (lift <= 0 && level.y > ENGINE_FROM));
  const stands = lift <= 0 && hasLanded({ level });
  const thrust = stands || falls ? 0 : Math.max(lift, within((change + GRAVITY) / (PUSH + GRAVITY), 0, 1));
  return { ...level, vy, y: level.y + vy * seconds, thrust };
}

/** The lever that takes it to a height so many metres below, as fast as it can still brake. */
const down = (room: number, most: number, touch: number): number => {
  if (room < 0) return Math.min(1, -room * 0.2);
  // So fast only high up, where `most` is how fast the air can brake it.
  return -(most > FALLS ? most : Math.min(most, Math.min(Math.sqrt(2 * BRAKES * room), room * 1.6) + touch)) / FALLS;
};

export function guides({ hull, level, home }: Trip, { turn, throttle, lift = 0 }: Helm): Helm {
  const { y, needs = CLEAR } = level;
  // Nothing to keep away from out there, and nothing to land on.
  if (isInSpace(level)) return { turn, throttle, lift };
  const slow = lift < 0 ? FALLS : COASTS;
  const falls = y > SKY ? Math.min(DIVES, Math.sqrt(slow ** 2 + 2 * AIR_BRAKES * (y - SKY))) : slow;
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

/** It leans the way it goes, and rolls slowly when it floats in space. */
export function lies(hull: Hull, time: number, calm: boolean, level: Level): Pose {
  const free = Math.min(1, (level.y - level.floor) / 3);
  const sways = calm ? 0 : free * 0.006;
  const floats = calm ? 0 : within((level.y - SPACE) / 150, 0, 1) * 0.22;
  return {
    position: [hull.x, level.y, hull.z],
    heading: (hull.heading * 180) / Math.PI,
    tilt: -0.3 * (along(hull) / TOP_SPEED) * free + sways * Math.sin(time * 1.9) + floats * Math.sin(time * 0.23),
    roll: -0.3 * (across(hull) / TOP_SPEED) * free + sways * Math.sin(time * 1.4) + floats * Math.sin(time * 0.31),
  };
}

export const drive: Drive = {
  shape, step: fly, pose: lies, topSpeed: TOP_SPEED, view: { back: 31, up: 11, ahead: 5 },
  flies: { rise, guides, alone: () => ({ turn: 0, throttle: 0 }), burns, least: 0, most: SPACE + FURTHEST, climbs: 1, over: CLEAR, space: SPACE, looks: { metres: 90, slope: 0.8 } },
};
