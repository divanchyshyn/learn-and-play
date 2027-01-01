import { toward } from './space';

/** What passes the rocket in space. It comes from far away, goes by, and is gone. Pure functions of time. */
export interface Pass {
  /** Metres from the rocket to where it is half-way, and which way it goes. */
  near: readonly [x: number, y: number, z: number];
  way: readonly [x: number, y: number, z: number];
  /** Metres a second. */
  speed: number;
  /** Metres from half-way to where it appears, and to where it is gone. */
  reach: number;
  /** Seconds after the rocket comes up before it appears, and until it comes again. Below 0 it is on its way already. */
  first: number;
  every: number;
}

/** The berth of the rocket looks at 58 degrees, so most of them cross what is seen that way. */
export const STATION: Pass = { near: toward(60, -33, 330), way: toward(-25, 2), speed: 17, reach: 900, first: -32, every: 125 };
export const SATELLITES: readonly Pass[] = [
  // Towards the rocket from ahead, and by on its right.
  { near: toward(-32, 5, 48), way: toward(238, 33), speed: 48, reach: 1000, first: 2, every: 64 },
  // Across, from the right.
  { near: toward(58, -30, 120), way: toward(150, -6), speed: 30, reach: 900, first: 6, every: 83 },
  // From behind, by on its left, and away.
  { near: toward(148, 20, 46), way: toward(52, -36), speed: 42, reach: 1000, first: 22, every: 71 },
];
/** The first of a long row. */
export const ROW: Pass & { many: number; apart: number } = { near: toward(64, -25, 380), way: toward(146, -4), speed: 55, reach: 1000, first: 14, every: 92, many: 26, apart: 26 };

/** Metres before (below 0) or after half-way. */
export const alongOf = ({ speed, reach, first, every }: Pass, time: number): number | null =>
  time < first ? null : ((time - first) % every) * speed - reach;
/** It grows out of nothing far away, and is gone again at the end. */
export const sizeAt = ({ reach }: Pass, along: number): number => Math.min(1, Math.max(0, (reach - Math.abs(along)) / 200));
