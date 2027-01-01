import { createRng } from '../../maths';
import type { Rng } from '../../maths';
import { landAt } from '../harbour/land';
import { byDam, DAM_HALF, fromDam, inLake, shore } from '../harbour/places';
import { once } from '../once';
import type { Point } from '../shapes';

/** Where people live around the fjord. Only numbers here: `houses.ts` has the shapes. */

export type Kind = 'house' | 'wharf' | 'boathouse' | 'church' | 'hotel' | 'barn';

export interface Site {
  kind: Kind;
  x: number;
  z: number;
  /** The height of its floor above the sea. */
  y: number;
  /** The lowest ground under it, which its foundation reaches. */
  foot: number;
  /** Turned this much, in radians: at 0 its front is towards the player (+z). */
  turn: number;
  /** Along the front, from front to back, and from the floor to the eaves. */
  wide: number;
  deep: number;
  high: number;
  /** The end of the roof, and not its long side, faces the sea. */
  gable: boolean;
  colour: string;
  roof: string;
  /** Seen from all sides, so it has windows at the back too. */
  open?: boolean;
  /** Everyone is at home: there is light in all its windows. */
  home?: boolean;
  /** From 0 to 1, for what differs between houses that are otherwise alike. */
  seed: number;
}

/** A place this far in from the shore in this direction, and the way to the sea from there. */
export function inland(angle: number, metres: number): { x: number; z: number; turn: number } {
  const far = shore(angle) + metres;
  const at = (a: number) => [Math.cos(a) * shore(a), -Math.sin(a) * shore(a)] as const;
  const [[x0, z0], [x1, z1]] = [at(angle - 0.02), at(angle + 0.02)];
  // Straight out from the shoreline, which is seldom straight towards the middle.
  return { x: Math.cos(angle) * far, z: -Math.sin(angle) * far, turn: Math.atan2(z1 - z0, -(x1 - x0)) };
}

const degrees = Math.PI / 180;
/** The town, from its first house to its last, and the fishing village. In radians. */
export const TOWN = { from: 29 * degrees, to: 66 * degrees } as const;
export const VILLAGE = { from: 86 * degrees, to: 103 * degrees } as const;
/** The old wharf in the middle of the town: narrow houses side by side. */
export const WHARF = { from: 43 * degrees, to: 52.4 * degrees, inland: 7 } as const;

/** The chairlift, in metres in from the shore, and its height above the ground. The town ends below it. */
export const LIFT = { angle: 36.8 * degrees, from: 112, to: 208, high: 9 } as const;
/** How far around the middle of the resort the snow lies lower than elsewhere. */
export const RESORT = { ...inland(36.6 * degrees, 168), radius: 125 } as const;

const WHITE = '#dcdad0';
const HOUSES = [WHITE, WHITE, WHITE, '#d3c9ae', '#b88a3c', '#8e3426', '#8e3426', '#6f8478', '#5c7383', '#b7a68a'] as const;
const WHARVES = ['#8e2f22', '#c08a35', '#dcdad0', '#7a2a20', '#a9632d', '#cfae62', '#6c3a2a'] as const;
const SHEDS = ['#84291d', '#84291d', '#93362a', '#a8752e', '#d6d3c8'] as const;
const ROOFS = ['#33363a', '#33363a', '#3c3a38', '#6a3a2c', '#7a4330'] as const;

/** How far its corners are from its middle. */
export const reach = ({ wide, deep }: Pick<Site, 'wide' | 'deep'>): number => Math.hypot(wide, deep) / 2;

type Plan = Pick<Site, 'kind' | 'wide' | 'deep' | 'high' | 'gable' | 'colour' | 'roof'>;
function stand(angle: number, metres: number, twist: number, rng: Rng, plan: Plan, y?: number): Site {
  const { x, z, turn: toSea } = inland(angle, metres);
  const turn = toSea + twist;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => {
    const [across, out] = [(a! * plan.wide) / 2, (b! * plan.deep) / 2];
    return landAt(x + across * cos + out * sin, z - across * sin + out * cos);
  });
  const foot = Math.min(...corners);
  // Dug in a little at the back, on a wall at the front.
  return { ...plan, x, z, turn, foot, y: y ?? Math.max(2.4, foot + (Math.max(...corners) - foot) * 0.48), seed: rng.next() };
}

/** Whether two of them would touch, seen from above. */
export function overlap(a: Site, b: Site, gap = 0): boolean {
  const sides = (s: Site) => [[Math.cos(s.turn), -Math.sin(s.turn), s.wide / 2], [Math.sin(s.turn), Math.cos(s.turn), s.deep / 2]] as const;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  // Clear when there is a line between them along one of their walls.
  return ![...sides(a), ...sides(b)].some(([ax, az]) => {
    const half = [...sides(a), ...sides(b)].reduce((sum, [x, z, long]) => sum + Math.abs(x * ax + z * az) * long, 0);
    return Math.abs(dx * ax + dz * az) > half + gap;
  });
}

function house(rng: Rng): Plan {
  const gable = rng.chance(0.45);
  const [long, short] = [9 + rng.next() * 3.5, 7 + rng.next() * 1.6];
  return { kind: 'house', wide: gable ? short : long, deep: gable ? long : short, high: rng.chance(0.7) ? 5.4 : 3.1, gable, colour: rng.pick(HOUSES), roof: rng.pick(ROOFS) };
}

/** Rows of houses up the slope, thinner the higher they are, wherever there is room. */
function rows(into: Site[], rng: Rng, { from, to }: { from: number; to: number }, lines: readonly (readonly [metres: number, share: number])[]): void {
  for (const [metres, share] of lines) {
    const step = 11.6 / (shore((from + to) / 2) + metres);
    for (let angle = from + rng.next() * step; angle < to; angle += step * (0.95 + rng.next() * 0.22)) {
      // Fewer towards the ends, so that it does not stop with a line.
      const end = Math.min(1, Math.min(angle - from, to - angle) / (6 * degrees));
      const [up, twist] = [metres + (rng.next() - 0.5) * 6, (rng.next() - 0.5) * 0.24];
      const site = stand(angle, up, twist, rng, house(rng));
      if (!rng.chance(share * (0.5 + 0.5 * end))) continue;
      // Up there is the ski resort.
      if (metres > 92 && angle > 32.5 * degrees && angle < 41 * degrees) continue;
      // Too steep to build on.
      if (site.foot < 0.6 || site.y - site.foot > 4.6) continue;
      if (!into.some((other) => overlap(site, other, 1.2))) into.push(site);
    }
  }
}

function town(): Site[] {
  const rng = createRng('town');
  const all: Site[] = [
    stand(39.5 * degrees, 40, 0, rng, { kind: 'church', wide: 11, deep: 24, high: 7.5, gable: true, colour: '#e2e0d8', roof: '#33363a' }),
    stand(57.5 * degrees, 14, 0, rng, { kind: 'hotel', wide: 38, deep: 13, high: 12.4, gable: false, colour: '#d8cfb4', roof: '#3a3f40' }),
  ];
  for (let angle = WHARF.from; angle < WHARF.to;) {
    const wide = 6.6 + rng.next() * 2.2;
    const step = wide / 2 / (shore(angle) + WHARF.inland);
    all.push(stand(angle + step, WHARF.inland, 0, rng, { kind: 'wharf', wide, deep: 14, high: 7.6 + rng.next() * 2, gable: true, colour: WHARVES[all.length % WHARVES.length]!, roof: rng.pick(ROOFS) }, 2.4));
    angle += (wide + 0.7) / (Math.cos(all.at(-1)!.turn - Math.atan2(-Math.cos(angle), Math.sin(angle))) * (shore(angle) + WHARF.inland));
  }
  rows(all, rng, TOWN, [[14, 1], [28, 1], [42, 1], [56, 0.95], [70, 0.85], [85, 0.7], [101, 0.5], [118, 0.3]]);
  return all;
}

/** The lodge at the bottom of the runs, and cabins beside them. */
function resort(): Site[] {
  const rng = createRng('resort');
  const wood = ['#6b4526', '#7d5530', '#5a3c26'] as const;
  const all = [stand(36.4 * degrees, 97, 0, rng, { kind: 'house', wide: 22, deep: 10, high: 5.6, gable: false, colour: '#6b4526', roof: '#3a3a3a' })];
  for (const [angle, metres] of [[32.6, 112], [31.8, 126], [33, 128], [32, 142], [40.4, 112], [41.2, 124], [40.2, 128], [41.4, 140], [41, 154], [32.4, 158]] as const) {
    const site = stand(angle * degrees, metres, (rng.next() - 0.5) * 0.5, rng, { kind: 'house', wide: 8.5, deep: 7, high: 3, gable: rng.chance(0.5), colour: rng.pick(wood), roof: '#d9dee2' });
    if (!all.some((other) => overlap(site, other, 1))) all.push(site);
  }
  return all;
}

function village(): Site[] {
  const rng = createRng('village');
  const all: Site[] = [];
  const [from, to] = [VILLAGE.from + 1.5 * degrees, VILLAGE.to - 1.5 * degrees];
  for (let angle = from; angle < to; angle += (10.5 + rng.next() * 5) / shore(angle)) {
    const site = stand(angle, -2.5 - rng.next() * 2, (rng.next() - 0.5) * 0.12, rng, { kind: 'boathouse', wide: 6.4 + rng.next() * 1.4, deep: 10 + rng.next() * 2, high: 3.4 + rng.next(), gable: true, colour: rng.pick(SHEDS), roof: rng.pick(ROOFS) }, 1.9);
    if (!all.some((other) => overlap(site, other, 1.5))) all.push(site);
  }
  rows(all, rng, VILLAGE, [[24, 0.95], [38, 0.75], [53, 0.55]]);
  return all;
}

/** Farms on the nearest shore, each with a red barn, and where their fields are: in from the shore, and along it, from and to. */
export const FARMS = [
  { angle: 182 * degrees, field: { from: 184 * degrees, to: 194 * degrees, near: 18, far: 74 } },
  { angle: 197 * degrees, field: { from: 199.5 * degrees, to: 208 * degrees, near: 18, far: 72 } },
  { angle: 337 * degrees, field: { from: 326 * degrees, to: 334.5 * degrees, near: 18, far: 78 } },
] as const;

function farms(): Site[] {
  const rng = createRng('farms');
  const all: Site[] = [];
  for (const { angle } of FARMS) {
    all.push(stand(angle, 44, 0.5, rng, { kind: 'barn', wide: 19, deep: 11, high: 6, gable: false, colour: '#84291d', roof: '#3c3a38' }));
    all.push(stand(angle - 0.012, 22, -0.1, rng, { kind: 'house', wide: 12, deep: 8, high: 5.4, gable: false, colour: WHITE, roof: '#33363a' }));
  }
  // Houses that stand alone, or two together, all around the fjord.
  for (let at = -34; at < 326; at += 5 + rng.next() * 6) {
    const angle = at * degrees;
    if ([TOWN, VILLAGE].some(({ from, to }) => angle > from - 0.03 && angle < to + 0.03)) continue;
    for (let i = rng.int(1, 3); i > 0; i -= 1) {
      const site = stand(angle + (rng.next() - 0.5) * 0.09, 17 + rng.next() * 34, (rng.next() - 0.5) * 0.5, rng, house(rng));
      const inField = FARMS.some(({ field }) => { const way = Math.atan2(-site.z, site.x); const turn = way < 0 ? way + Math.PI * 2 : way; return turn > field.from - 0.04 && turn < field.to + 0.04; });
      if (site.foot > 0.6 && site.y - site.foot < 4.6 && !inField && !all.some((other) => overlap(site, other, 3))) all.push(site);
    }
  }
  return all;
}

/** Metres from the middle of the ravine below the dam that are kept clear. */
const CLEAR = 34;
/** Whether the lake, its dam and the water below it need this place, for something that stands so many metres from it. */
export function byWater(x: number, z: number, lake: number, ravine = CLEAR): boolean {
  if (x < 0 || z < 0) return false;
  const inside = inLake(x, z);
  if (inside <= -300) return false;
  const [up, aside] = fromDam(x, z);
  return inside > -lake || (up < 12 && up > -170 && Math.abs(aside) < (up > -14 ? DAM_HALF + ravine : ravine));
}
/** The house of those who look after the dam, on the bank beside it. */
function keeper(): Site {
  const { x, z } = byDam(10, 74);
  const [wide, deep] = [10, 7.5];
  return { kind: 'house', x, z, turn: Math.atan2(x, z) + Math.PI + 0.5, foot: landAt(x, z) - 1, y: landAt(x, z) + 0.4, wide, deep, high: 3.1, gable: false, colour: '#8e3426', roof: '#33363a', open: true, home: true, seed: 0.302 };
}

let made: readonly Site[] | null = null;
/** Every building around the fjord, worked out once. */
export const sites = (): readonly Site[] => (made ??= [...[...resort(), ...town(), ...village(), ...farms()].filter((site) => !byWater(site.x, site.z, 30)), keeper()]);

/** How high a roof is above the eaves. */
export const rises = ({ kind, wide, deep, gable }: Site): number => (kind === 'hotel' ? 4.2 : (gable ? wide : deep) * (kind === 'church' ? 0.62 : 0.42));
/** The highest point of a building, spires and chimneys too. */
export const topOfSite = (site: Site): number => site.y + (site.kind === 'church' ? 27 : site.high + rises(site) + 1.2);

/** The road bridge over the mouth of the fjord: its two ends, and how high its towers are. */
export const BRIDGE = (() => {
  const [a, b] = [inland(103.6 * degrees, 7), inland(119.5 * degrees, 7)];
  return { a, b, long: Math.hypot(b.x - a.x, b.z - a.z), low: 3.2, high: 20, tower: 47, towers: [0.24, 0.76] } as const;
})();
/** The road on the bridge, from 0 to 1. */
export function onBridge(t: number, aside = 0): Point {
  const { a, b, long, low, high } = BRIDGE;
  const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
  return [a.x + (b.x - a.x) * t - dz * aside, low + (high - low) * Math.sin(Math.PI * t) ** 0.8, a.z + (b.z - a.z) * t + dx * aside];
}
/** The bridge here, for something this wide: its top, and what is free below its road. Nothing is free by its towers and its ends. Null beside it. */
export function bridgeAt(x: number, z: number, radius: number): { top: number; under: number } | null {
  const { a, b, long, tower, towers } = BRIDGE;
  const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
  const t = Math.min(long, Math.max(0, (x - a.x) * dx + (z - a.z) * dz));
  if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) >= radius + 6) return null;
  const isClosed = t < radius || t > long - radius || towers.some((one) => Math.abs(t - one * long) < radius + 2);
  // The road is lowest nearest to land.
  const under = isClosed ? 0 : Math.min(onBridge((t - radius) / long)[1], onBridge((t + radius) / long)[1]) - 1.8;
  return { top: tower + 2, under };
}

const liftLine = once(() => {
  const [a, b] = [inland(LIFT.angle, LIFT.from), inland(LIFT.angle, LIFT.to)];
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  return { a, long, dx: (b.x - a.x) / long, dz: (b.z - a.z) / long };
});
function liftTop(x: number, z: number, radius: number): number {
  const { a, long, dx, dz } = liftLine();
  const t = Math.min(long, Math.max(0, (x - a.x) * dx + (z - a.z) * dz));
  const [atX, atZ] = [a.x + dx * t, a.z + dz * t];
  return Math.hypot(x - atX, z - atZ) < radius + 5 ? landAt(atX, atZ) + LIFT.high + 4 : 0;
}

const CELL = 24;
/** One number for a square, because text made in every look-up is slow. */
const cellAt = (i: number, j: number): number => i * 4096 + j;
let near: Map<number, Site[]> | null = null;
/** The top of what is built here, for something this wide that flies over it. 0 where there is nothing. */
export const builtAt = (x: number, z: number, radius = 0): number => Math.max(bridgeAt(x, z, radius)?.top ?? 0, housesAt(x, z, radius));
/** The same without the bridge, which something small can fly under. */
export function housesAt(x: number, z: number, radius = 0): number {
  if (!near) {
    near = new Map();
    for (const site of sites()) {
      const key = cellAt(Math.floor(site.x / CELL), Math.floor(site.z / CELL));
      const there = near.get(key);
      if (there) there.push(site);
      else near.set(key, [site]);
    }
  }
  let top = liftTop(x, z, radius);
  const [far, a, b] = [Math.ceil((radius + 21) / CELL), Math.floor(x / CELL), Math.floor(z / CELL)];
  for (let i = a - far; i <= a + far; i += 1) {
    for (let j = b - far; j <= b + far; j += 1) {
      const there = near.get(cellAt(i, j));
      if (there) for (const site of there) if (Math.hypot(x - site.x, z - site.z) < reach(site) + radius) top = Math.max(top, topOfSite(site));
    }
  }
  return top;
}
