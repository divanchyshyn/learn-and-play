import { BERTHS, QUAYS, shore, slipHeight, slipTop } from '../three/harbour/places';

/** Where a boat can go in the fjord, seen from above: x to the right, z towards the player, in metres. */

/** Something round that is in the way. */
export interface Round {
  x: number;
  z: number;
  radius: number;
}

interface Block {
  x: readonly [number, number];
  z: readonly [number, number];
}

/** Boats turn here, before the mountains come so close that they look like a drawing. */
const SHALLOWS = 45;
/** The edge of the fjord in this direction. */
export const edge = (angle: number): number => shore(angle) - SHALLOWS;

/** Skerries, with the lighthouse on the first. */
export const SKERRIES: readonly Round[] = [
  { x: -96, z: -150, radius: 11 },
  { x: -118, z: -34, radius: 9 },
  { x: 118, z: -128, radius: 7 },
];

/** An old coaster that ran up on the last of them. Its stern is under water. */
export const WRECK = { x: 98, z: -124, heading: 1.77 } as const;
const wreckRounds: readonly Round[] = [-11, -4, 3, 10].map((ahead) => ({ x: WRECK.x + Math.sin(WRECK.heading) * ahead, z: WRECK.z + Math.cos(WRECK.heading) * ahead, radius: 4.6 }));
/** Everything round that never moves. */
const ROUNDS: readonly Round[] = [...SKERRIES, ...wreckRounds];

/** What there is to find on a trip. The names are saved in the progress, so they never change. */
export const PLACES = ['lighthouse', 'seals', 'wreck', 'barge'] as const;
export type Place = (typeof PLACES)[number];
/** Those that are found by coming this close. The barge has to be touched. */
const NEAR: readonly (Round & { place: Place })[] = [
  { place: 'lighthouse', ...SKERRIES[0]!, radius: 46 },
  { place: 'seals', ...SKERRIES[1]!, radius: 38 },
  { place: 'wreck', x: WRECK.x, z: WRECK.z, radius: 44 },
];
/** The place that is here, if there is one. */
export const placeAt = (x: number, z: number): Place | null => NEAR.find((one) => Math.hypot(x - one.x, z - one.z) < one.radius)?.place ?? null;

/** The slip goes on under the sea, and is in the way for as long as the keel would touch it. */
const DRAUGHT = 2.2;
const slipReaches = slipTop - (slipHeight(slipTop) + DRAUGHT) / ((slipHeight(slipTop) - slipHeight(slipTop - 12)) / 12);
const BLOCKS: readonly Block[] = [...QUAYS, { x: [-5, 5], z: [slipReaches, slipTop] }];

export interface Push {
  x: number;
  z: number;
}

/**
 * How far something round has to be moved to be clear of quays, skerries and
 * shore, and of what else is `there`. Nothing when it is clear.
 */
export function pushOff(x: number, z: number, radius: number, there: readonly Round[] = []): Push | null {
  let [toX, toZ] = [x, z];
  // One push may lead into the next thing, as in a corner.
  for (let round = 0; round < 4; round += 1) {
    const [beforeX, beforeZ] = [toX, toZ];
    for (const block of BLOCKS) {
      const [nearX, nearZ] = [Math.max(block.x[0], Math.min(block.x[1], toX)), Math.max(block.z[0], Math.min(block.z[1], toZ))];
      const [dx, dz] = [toX - nearX, toZ - nearZ];
      const far = Math.hypot(dx, dz);
      if (far >= radius) continue;
      if (far > 0) {
        toX = nearX + (dx / far) * radius;
        toZ = nearZ + (dz / far) * radius;
      } else {
        // The middle is inside: out by the shortest way.
        const ways = [[block.x[0] - radius, toZ], [block.x[1] + radius, toZ], [toX, block.z[0] - radius], [toX, block.z[1] + radius]] as const;
        [toX, toZ] = ways.reduce((best, way) => (Math.hypot(way[0] - toX, way[1] - toZ) < Math.hypot(best[0] - toX, best[1] - toZ) ? way : best));
      }
    }
    for (const list of [ROUNDS, there]) {
      for (const one of list) {
        const [dx, dz] = [toX - one.x, toZ - one.z];
        const far = Math.hypot(dx, dz) || 0.001;
        if (far >= radius + one.radius) continue;
        toX = one.x + (dx / far) * (radius + one.radius);
        toZ = one.z + (dz / far) * (radius + one.radius);
      }
    }
    const out = Math.hypot(toX, toZ);
    const most = edge(Math.atan2(-toZ, toX)) - radius;
    if (out > most) {
      toX *= most / out;
      toZ *= most / out;
    }
    if (toX === beforeX && toZ === beforeZ) break;
  }
  return toX === x && toZ === z ? null : { x: toX - x, z: toZ - z };
}

/** The other vehicles at their berths. */
export const mooredAt = (berth: number, long: number): Round => {
  const { x, z } = BERTHS[berth % BERTHS.length]!;
  return { x, z, radius: long / 2 };
};
