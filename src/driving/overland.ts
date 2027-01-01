import { drawnAt, landAt, onDam } from '../three/harbour/land';
import { fromDam, inLake, LAKE, shore } from '../three/harbour/places';
import { once } from '../three/once';
import { BRIDGE, bridgeAt, builtAt, housesAt } from '../three/shore/sites';
import { forest } from '../three/shore/trees';
import { edge, inland, SUMMIT, TALL } from './world';

/** What is below something that flies in over the villages and mountains. */

const angleOf = (x: number, z: number): number => Math.atan2(-z, x);
/** Everything that stands on land, or on posts at the shore, is further out than this. */
const isOut = (x: number, z: number, radius: number): boolean => Math.hypot(x, z) + radius > edge(angleOf(x, z));

const CELL = 16;
/** Trees by where they stand. Each of them has x, z, its top and how wide it is. */
/** One number for a square, because text made in every look-up is slow. */
const cellAt = (i: number, j: number): number => i * 4096 + j;
const trees = once(() => {
  const all = new Map<number, (readonly [number, number, number, number])[]>();
  for (const { x, y, z, tall } of forest().flat()) {
    const key = cellAt(Math.floor(x / CELL), Math.floor(z / CELL));
    const there = all.get(key);
    if (there) there.push([x, z, y + tall, tall * 0.2]);
    else all.set(key, [[x, z, y + tall, tall * 0.2]]);
  }
  return all;
});
function treesAt(x: number, z: number, radius: number): number {
  let top = 0;
  const all = trees();
  const [a, b, far] = [Math.floor(x / CELL), Math.floor(z / CELL), Math.ceil((radius + 3) / CELL)];
  for (let i = a - far; i <= a + far; i += 1) {
    for (let j = b - far; j <= b + far; j += 1) {
      const there = all.get(cellAt(i, j));
      if (there) for (const [atX, atZ, high, wide] of there) if (high > top && Math.hypot(x - atX, z - atZ) < radius + wide) top = high;
    }
  }
  return top;
}

export interface Below {
  /** The ground as it is drawn, for what lands on it, or the top of the dam. 0 at sea, and a little above the water of the lake, where nothing that hovers gets lower. */
  ground: number;
  /** The top of houses, trees and the bridge. Nothing lands on them. */
  stands: number;
  /** The highest it can be under the bridge. */
  ceiling: number;
}
/** As low as the drone gets over the sea. */
const HOVERS = 1.2;
const SEA: Below = { ground: 0, stands: 0, ceiling: Infinity };
/** What is below something this wide at the height `y`. Only the shore and what is behind it. */
export function belowAt(x: number, z: number, radius: number, y: number): Below {
  if (!isOut(x, z, radius)) return SEA;
  const angle = angleOf(x, z);
  const metres = Math.hypot(x, z) - shore(angle);
  const bridge = bridgeAt(x, z, radius);
  const isUnder = bridge !== null && y <= bridge.under - TALL;
  let ground = metres <= 0 ? 0 : Math.max(0, drawnAt(angle, metres));
  if (x > 0 && z > 0) {
    if (inLake(x, z) > -radius) ground = Math.max(ground, LAKE.level + HOVERS);
    if (onDam(x, z, radius)) ground = Math.max(ground, LAKE.crest);
  }
  return {
    ground,
    stands: Math.max(housesAt(x, z, radius), treesAt(x, z, radius), bridge && !isUnder ? bridge.top : 0),
    ceiling: isUnder ? bridge.under - TALL : Infinity,
  };
}

/** The lowest a camera gets here. It rises before it is over a roof, and is not lifted over the bridge. */
export function cameraOver(x: number, z: number): number {
  if (!isOut(x, z, 24)) return -Infinity;
  const ground = landAt(x, z);
  let least = ground + Math.min(5, ground);
  for (const wide of [2, 8, 14, 20]) {
    const top = housesAt(x, z, wide);
    if (top > 0) least = Math.max(least, top + 3 - (wide - 2) * 0.9);
  }
  return least;
}
/** The highest it gets behind something low that is near the bridge, so that it passes under the road with it. */
export function cameraUnder(x: number, z: number, y: number): number {
  if (y > 12) return Infinity;
  const { a, b, long } = BRIDGE;
  const t = Math.min(1, Math.max(0, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / long ** 2));
  const away = Math.hypot(x - a.x - (b.x - a.x) * t, z - a.z - (b.z - a.z) * t);
  return Math.max(10.5, y + 3) + Math.max(0, away - 55) * 0.4;
}

/** So high something that can stop has to be to go on this way. It looks so many metres ahead. */
const AHEAD = { metres: 42, step: 6, clear: 4, slope: 0.4 } as const;
export function needsAhead(x: number, z: number, way: number, radius: number, y: number): number {
  let needs = 0;
  for (let far = 0; far <= AHEAD.metres; far += AHEAD.step) {
    const { ground, stands } = belowAt(x + Math.sin(way) * far, z + Math.cos(way) * far, radius + 1, y);
    const top = Math.max(ground, stands);
    if (top > 0) needs = Math.max(needs, top + AHEAD.clear - Math.max(0, far - AHEAD.step * 2) * AHEAD.slope);
  }
  return needs;
}

/** The heights for what cannot stop are worked out for squares this wide, this far out to each side. */
const GRID = { step: 10, out: 800 } as const;
/** It stays this high above everything, and never has to climb more steeply than this, whichever way it turns. */
const [OVER, SLOPE] = [14, 0.4];
/** But only so high above the bare banks of the lake and its dam, so that there is a way down to the water, and so far from it. Not in front of the dam, where the land is steep. */
const [OVER_BANK, BANK] = [6, 40];
/** A peak between two squares is seen from these places. */
const MIDDLES = [[0, 0], [5, 0], [0, 5], [5, 5], [-5, 5]] as const;
const COUNT = (GRID.out * 2) / GRID.step + 1;
const heights = once((): Float32Array => {
  const all = new Float32Array(COUNT * COUNT);
  for (let j = 0; j < COUNT; j += 1) {
    for (let i = 0; i < COUNT; i += 1) {
      const [x, z] = [i * GRID.step - GRID.out, j * GRID.step - GRID.out];
      let top = -Infinity;
      let stands = 0;
      // Where a boat cannot be, it cannot come down on the water either.
      // The lake is water too.
      const inside = x > 0 && z > 0 ? inLake(x, z) : -Infinity;
      if (inside > 8) {
        all[j * COUNT + i] = -Infinity;
        continue;
      }
      if (isOut(x, z, 0) && Math.hypot(x, z) < inland(angleOf(x, z)) + 60) {
        stands = Math.max(builtAt(x, z, 14), treesAt(x, z, 10));
        top = Math.max(1, ...MIDDLES.map(([dx, dz]) => landAt(x + dx, z + dz)), stands);
      }
      if (Math.hypot(x - SUMMIT.x, z - SUMMIT.z) < 30) top = Math.max(top, SUMMIT.top + 2);
      all[j * COUNT + i] = top + (inside > -BANK && stands === 0 && fromDam(x, z)[0] > -6 ? OVER_BANK : OVER);
    }
  }
  // From each place down to the sides, first one way and then the other.
  const lowers = (from: number, to: number, by: 1 | -1) => {
    for (let j = from; j !== to; j += by) {
      for (let i = from; i !== to; i += by) {
        for (const [di, dj] of [[-by, 0], [-by, -by], [0, -by], [by, -by]] as const) {
          if (i + di < 0 || i + di >= COUNT || j + dj < 0 || j + dj >= COUNT) continue;
          const high = all[(j + dj) * COUNT + i + di]! - Math.hypot(di, dj) * GRID.step * SLOPE;
          if (high > all[j * COUNT + i]!) all[j * COUNT + i] = high;
        }
      }
    }
  };
  lowers(0, COUNT, 1);
  lowers(COUNT - 1, -1, -1);
  return all;
});
/** So high something that cannot stop has to be here, to get over the land around it whichever way it turns. Below 0 far from land. */
export function needsAround(x: number, z: number): number {
  const at = (value: number): number => Math.min(COUNT - 1.001, Math.max(0, (value + GRID.out) / GRID.step));
  const [a, b] = [at(x), at(z)];
  const [i, j] = [Math.floor(a), Math.floor(b)];
  const [u, v] = [a - i, b - j];
  const all = heights();
  const row = (k: number): number => all[k * COUNT + i]! * (1 - u) + all[k * COUNT + i + 1]! * u;
  return row(j) * (1 - v) + row(j + 1) * v;
}
