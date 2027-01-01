import { yAt } from './heights';
import { toward } from './space';

/** What passes the rocket in space. Each goes round at a height of its own, and its own way: it comes from far away, goes by, and is gone. Pure functions of time. */
export interface Pass {
  what: 'station' | 'satellite' | 'telescope' | 'rock' | 'row';
  /** Real km above the Earth, and metres above the sea in the game. */
  km: number;
  y: number;
  /** Metres from the rocket to where it is half-way, and which way it goes. */
  near: readonly [x: number, z: number];
  way: readonly [x: number, z: number];
  /** Metres a second. */
  speed: number;
  /** Metres from half-way to where it appears, and to where it is gone. */
  reach: number;
  /** Seconds after the rocket comes within sight of it before it appears, and until it comes again. Below 0 it is on its way already. */
  first: number;
  every: number;
  /** How many metres below it the rocket comes within sight of it. */
  below: number;
  /** How many times as large as its model. The rocket goes past the lowest ones so fast that they have to be seen at once. */
  size?: number;
}

/** Half-way so many seconds after the rocket comes within sight: then it has just flown past it, and the camera looks down on it. */
type Asked = Omit<Pass, 'y' | 'near' | 'way' | 'first'> & { near: readonly [heading: number, far: number]; heading: number; halfway: number };
function pass({ near: [heading, far], heading: goes, halfway, ...rest }: Asked): Pass {
  const [[x, , z], [dx, , dz]] = [toward(heading, 0, far), toward(goes, 0)];
  return { ...rest, y: yAt(rest.km), near: [x, z], way: [dx, dz], first: halfway - rest.reach / rest.speed };
}

/** A long row that was sent up together not long ago. They fly below the space station until their own engines have lifted them. */
export const ROW = { ...pass({ what: 'row', km: 300, near: [64, 430], heading: 146, speed: 55, reach: 1000, halfway: 5, every: 92, below: 700 }), many: 26, apart: 26 };
/** The berth of the rocket looks at 58 degrees, so most of them cross what is seen that way. Lowest first. */
export const PASSES: readonly Pass[] = [
  pass({ what: 'satellite', km: 160, size: 1.8, near: [66, 270], heading: 128, speed: 60, reach: 900, halfway: 4, every: 64, below: 500 }),
  pass({ what: 'satellite', km: 230, size: 1.8, near: [66, 290], heading: -18, speed: 50, reach: 900, halfway: 4, every: 71, below: 500 }),
  pass({ what: 'station', km: 350, near: [60, 300], heading: -25, speed: 17, reach: 900, halfway: 32, every: 125, below: 900 }),
  // Close by, towards the rocket from ahead. Long after the station, so that they are not there at once.
  pass({ what: 'satellite', km: 392, near: [-32, 62], heading: 238, speed: 48, reach: 1000, halfway: 75, every: 125, below: 900 }),
  // The space telescope.
  pass({ what: 'telescope', km: 540, near: [52, 150], heading: 142, speed: 24, reach: 900, halfway: 8, every: 90, below: 300 }),
  // Over the poles, as those that watch the weather do.
  pass({ what: 'satellite', km: 700, near: [90, 190], heading: 0, speed: 45, reach: 900, halfway: 7, every: 67, below: 250 }),
  pass({ what: 'rock', km: 900, near: [40, 170], heading: 130, speed: 30, reach: 900, halfway: 7, every: 97, below: 250 }),
  pass({ what: 'satellite', km: 1150, near: [60, 170], heading: 150, speed: 40, reach: 900, halfway: 6, every: 73, below: 250 }),
  pass({ what: 'satellite', km: 1500, near: [30, 200], heading: -60, speed: 40, reach: 900, halfway: 7, every: 79, below: 250 }),
];

/** So far above it the rocket loses sight of it. */
export const ABOVE = 1000;
export const isSeen = ({ y, below }: Pass, from: number): boolean => from > y - below && from < y + ABOVE;
/** Metres before (below 0) or after half-way. */
export const alongOf = ({ speed, reach, first, every }: Pass, time: number): number | null =>
  time < first ? null : ((time - first) % every) * speed - reach;
/** It grows out of nothing far away, and is gone again at the end, or when the rocket leaves it behind below. */
export const sizeAt = ({ reach, y }: Pass, along: number, from = y): number =>
  Math.min(1, Math.max(0, (reach - Math.abs(along)) / 200)) * Math.min(1, Math.max(0, (y + ABOVE - from) / 200));

/** Shooting stars: stones that burn up between these heights, in km, most of them in the middle. */
const BURNS = [64, 125] as const;
export const METEORS = 9;
/** Where one of them lights up, in metres from the rocket, which way it goes, and how long its tail is. It is used again. */
export interface Meteor { x: number; y: number; z: number; dx: number; dy: number; dz: number; long: number; speed: number; lasts: number }
export const newMeteor = (): Meteor => ({ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, long: 0, speed: 0, lasts: 1 });
const chance = (i: number, round: number, k: number): number => {
  const v = Math.sin(i * 127.1 + round * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Seconds between two from the same place in the row. */
const pause = (i: number): number => 3.1 + i * 0.37;
/** Which one it is now, and for how many seconds it has burnt. */
export const roundOf = (i: number, time: number): number => Math.floor(time / pause(i) + i * 0.41);
export const ageOf = (i: number, time: number): number => (((time / pause(i) + i * 0.41) % 1) + 1) % 1 * pause(i);
/** `facing` is the way the camera looks, in radians: most of them are where they can be seen. */
export function lightUp(out: Meteor, i: number, round: number, facing: number): void {
  const [at, far] = [facing + (chance(i, round, 1) - 0.5) * 1.7, 260 + chance(i, round, 2) * 520];
  out.x = Math.sin(at) * far;
  out.z = Math.cos(at) * far;
  out.y = -far * (0.25 + chance(i, round, 3) * 0.75);
  // All of them about the same way, as in a shower, and downwards.
  const goes = facing + 1.9 + (chance(i, round, 4) - 0.5) * 0.5;
  const falls = 0.45 + chance(i, round, 5) * 0.2;
  out.dx = Math.sin(goes) * Math.cos(falls);
  out.dy = -Math.sin(falls);
  out.dz = Math.cos(goes) * Math.cos(falls);
  // One in seven is a fireball.
  const large = chance(i, round, 6) > 0.86;
  out.long = large ? 210 : 70 + chance(i, round, 7) * 70;
  out.speed = large ? 190 : 300;
  out.lasts = large ? 2.2 : 0.7 + chance(i, round, 8) * 0.5;
}
/** From 0 to 1: how brightly they burn at this many metres above the sea. */
const [LOW, HIGH] = [yAt(BURNS[0]), yAt(BURNS[1])];
export const burnsAt = (y: number): number => Math.min(1, Math.max(0, Math.min((y - LOW) / 900, (HIGH - y) / 700)));
