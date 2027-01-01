/** How high the rocket is over the real Earth, and what it passes on the way. Pure numbers, without React or 3D. */

import { ORBIT, SPACE } from './world';

/** In km, where each layer of the air begins. */
export const LAYERS = [
  { id: 'troposphere', from: 0 },
  { id: 'stratosphere', from: 12 },
  { id: 'mesosphere', from: 50 },
  { id: 'thermosphere', from: 85 },
  { id: 'exosphere', from: 600 },
] as const;
export type Layer = (typeof LAYERS)[number]['id'];

/** And here space begins. */
export const SPACE_KM = 100;

/** Where these are found around the real Earth, in km. The mountain is the one with the landing pad. */
export const MARKS = [
  { id: 'mountain', at: 0.8 },
  { id: 'airliner', at: 10 },
  { id: 'ozone', at: 22 },
  { id: 'weatherBalloon', at: 38 },
  { id: 'shootingStars', at: 80 },
  { id: 'northernLights', at: 150 },
  { id: 'station', at: 400 },
  { id: 'satellites', at: 1200 },
] as const;
export type Mark = (typeof MARKS)[number]['id'];

/** What is told on the way up, lowest first. */
export const REACHED = [LAYERS[1], LAYERS[2], LAYERS[3], { id: 'space', from: SPACE_KM }, LAYERS[4]] as const;
export type Reached = (typeof REACHED)[number]['id'];

type Stop = readonly [from: number, to: number];
/** Straight lines from stop to stop. */
function through(stops: readonly Stop[], value: number): number {
  let i = 1;
  while (i < stops.length - 1 && value > stops[i]![0]) i += 1;
  const [[a, toA], [b, toB]] = [stops[i - 1]!, stops[i]!];
  return toA + ((toB - toA) * Math.min(1, Math.max(0, (value - a) / (b - a))));
}

const STATION_KM = 400;
/** Metres above where space begins in the game, and km, from the station and out. Further out than that takes fuel. */
const BEYOND: readonly Stop[] = [[ORBIT, STATION_KM], [ORBIT + 750, 600], [ORBIT + 4750, 2000]];
/**
 * Km above the pad it stands on at home, from the metres of the game. All the way to space the scale is the same. From there to the
 * station each metre is a little more than the last, so that the number never jumps or stands still where space begins.
 */
export function kmAt(y: number, space: number, rests: number): number {
  const each = SPACE_KM / (space - rests);
  if (y < space) return Math.max(0, (y - rests) * each);
  const out = y - space;
  if (out >= ORBIT) return through(BEYOND, out);
  return SPACE_KM + out * each + (STATION_KM - SPACE_KM - ORBIT * each) * (out / ORBIT) ** 2;
}

/** The other way: where something is in the game that is this many km above the real Earth. */
export function yAt(km: number): number {
  const each = SPACE_KM / SPACE;
  if (km <= SPACE_KM) return km / each;
  if (km >= STATION_KM) return SPACE + through(BEYOND.map(([out, at]) => [at, out] as const), km);
  const bends = (STATION_KM - SPACE_KM - ORBIT * each) / ORBIT ** 2;
  return SPACE + (Math.sqrt(each ** 2 + 4 * bends * (km - SPACE_KM)) - each) / (2 * bends);
}

/** From km to a place on the ladder, from 0 to 1. The low layers are thin, and would not be seen on an even one. */
const LADDER: readonly Stop[] = [[0, 0], [12, 0.17], [50, 0.35], [85, 0.51], [SPACE_KM, 0.58], [150, 0.66], [400, 0.76], [600, 0.84], [2000, 1]];
export const alongLadder = (km: number): number => through(LADDER, km);

/** How many of them begin at this height or lower. */
export function countBelow(all: readonly { from: number }[], km: number): number {
  let many = 0;
  while (many < all.length && km >= all[many]!.from) many += 1;
  return many;
}
export const layerAt = (km: number): Layer => LAYERS[Math.max(0, countBelow(LAYERS, km) - 1)]!.id;

const whole = { nb: new Intl.NumberFormat('nb'), en: new Intl.NumberFormat('en') };
const tenths = { nb: new Intl.NumberFormat('nb', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), en: new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) };
/** `830 m`, `4,2 km`, `37 km`. Rounded down, so that it never says 100 km before it is in space. */
export function shownHeight(km: number, language: 'nb' | 'en'): string {
  // A height such as 0.07 is a hair less in a computer.
  const exact = km + 1e-9;
  if (exact < 1) return `${whole[language].format(Math.floor(exact * 100) * 10)} m`;
  if (exact < 10) return `${tenths[language].format(Math.floor(exact * 10) / 10)} km`;
  return `${whole[language].format(exact < 1000 ? Math.floor(exact) : Math.floor(exact / 10) * 10)} km`;
}
