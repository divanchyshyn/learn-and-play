import { createRng } from '../maths';
import { BIRCHES, CABINS, FIRS, FLAG, GREENHOUSE, knollAt, KNOLLS, MARINA, QUARTER, TOWER, TRAWLER } from '../three/island/places';
import { RESORT, topOfSite } from '../three/shore/sites';
import { BERTHS, BUILD_AT, byDam, CRANE_AT, inFairway, inLake, LAKE, QUAY, QUAYS, SHED_AT, shore, slipHeight, slipTop } from '../three/harbour/places';

/** Where a vehicle can go in the fjord, seen from above: x to the right, z towards the player, in metres. */

/** Something round that is in the way. */
export interface Round {
  x: number;
  z: number;
  radius: number;
  /** How high above the sea it ends, for what flies. Left out when nothing can fly over it. */
  top?: number;
  /** Where it begins, for what hangs in the air. Left out when it stands on the ground. */
  foot?: number;
}

interface Block {
  x: readonly [number, number];
  z: readonly [number, number];
  top?: number;
}

/** Boats turn here, before the mountains come so close that they look like a drawing. */
const SHALLOWS = 45;
/** The edge of the fjord in this direction. Under the bridge boats get further: see `inFairway`. */
export const edge = (angle: number): number => shore(angle) - SHALLOWS;
/** And how far in over the mountains something that flies can go. After that the land soon ends. */
export const inland = (angle: number): number => shore(angle) + 290;

/** A landing pad on top of a mountain, straight across the fjord. `top` is its deck. */
export const SUMMIT = { x: 60, z: -445, radius: 9, top: 115.6 } as const;
/** From here one looks down on the clouds, and here they lie. */
const ABOVE = 215;
/** And here space begins. */
export const SPACE = 13_900;
/** So many metres above that the space station goes round, and the rocket stays with it. */
export const ORBIT = 2500;
export const CLOUDS_AT = 165;

/** The height of the water here: the sea, or the lake in the mountains. */
export const waterAt = (x: number, z: number): number => (x > 0 && z > 0 && inLake(x, z) > 0 ? LAKE.level : 0);

/** A rock that stands straight up from the sea. Only what flies can get to the nest on top of it. */
export const STACK = { x: -30, z: -196, radius: 8.5, top: 38 } as const;

/** A hot-air balloon that stays high over the fjord. `y` is the bottom of the basket. */
export const BALLOON = { x: -128, z: -96, y: 68, radius: 9, tall: 27 } as const;

/** What lies on the bed of the fjord. */
export const SUNK = {
  plane: { x: 48, z: -160, heading: 0.7 },
  chest: { x: -72, z: -104, heading: 2.2 },
  ship: { x: -57, z: -66, heading: 1.15 },
  fortress: { x: -60, z: 15, heading: -0.45 },
} as const;

/** Skerries, with the lighthouse on the first. */
export const SKERRIES: readonly Round[] = [
  { x: -96, z: -150, radius: 11 },
  { x: -118, z: -34, radius: 9 },
  { x: 118, z: -128, radius: 7 },
  { x: -95, z: 110, radius: 14 },
];
/** The cabin on the last of them, where its front points, and its jetty. */
export const CABIN = { x: -95, z: 109, turn: 0.9, top: 11.5, jetty: { x: -82, z: 119.5 } } as const;

/** The fish farm: rings with nets that reach far down, and the house on a barge beside them. */
export const FARM = { rings: [[152, 18], [172, 18], [152, 40], [172, 40]].map(([x, z]) => ({ x: x!, z: z!, radius: 9 })), house: { x: 193, z: 29, turn: Math.PI / 2, long: 14, wide: 8, top: 8 } } as const;
/** Lamps on the water that show the way, green and red. */
export const BUOYS = [{ x: -34, z: -72, green: true }, { x: -64, z: -152, green: false }, { x: 62, z: -112, green: true }, { x: -62, z: 58, green: false }, { x: 128, z: -62, green: true }] as const;
/** What floats at anchor or is built on the sea. */
const AFLOAT: readonly Round[] = [
  { ...CABIN.jetty, radius: 3, top: 2.5 },
  ...FARM.rings.map((ring) => ({ ...ring, top: 2.2 })),
  ...[-4, 4].map((aside) => ({ x: FARM.house.x, z: FARM.house.z + aside, radius: 5, top: FARM.house.top })),
  ...BUOYS.map(({ x, z }) => ({ x, z, radius: 1.1, top: 4 })),
];

/** An old coaster that ran up on the last of them. Its stern is under water. */
export const WRECK = { x: 98, z: -124, heading: 1.77 } as const;
const wreckRounds: readonly Round[] = [-11, -4, 3, 10].map((ahead) => ({ x: WRECK.x + Math.sin(WRECK.heading) * ahead, z: WRECK.z + Math.cos(WRECK.heading) * ahead, radius: 4.6 }));
/** Everything round that never moves. */
const ROUNDS: readonly Round[] = [...SKERRIES, STACK, ...wreckRounds, ...KNOLLS, ...AFLOAT];

/** On the edge of the fjord in this direction, in degrees, or so many metres further. */
const offshore = (degrees: number, further = 0): { x: number; z: number } => {
  const angle = (degrees * Math.PI) / 180;
  const far = edge(angle) + further;
  return { x: Math.cos(angle) * far, z: -Math.sin(angle) * far };
};
/** What there is to find on a trip. The names are saved in the progress, so they never change. */
export const PLACES = ['lighthouse', 'seals', 'wreck', 'barge', 'nest', 'balloon', 'plane', 'chest', 'summit', 'clouds', 'town', 'village', 'ferry', 'farm', 'cabin', 'resort', 'ship', 'fortress', 'whale', 'space', 'lake', 'geese'] as const;
export type Place = (typeof PLACES)[number];
/** Those that are found by coming this close, and at the right height. The barge has to be touched, and the ferry and the whale move: `advance` knows where they are. */
const NEAR: readonly (Round & { place: Place; from?: number })[] = [
  { place: 'lighthouse', ...SKERRIES[0]!, radius: 46 },
  { place: 'seals', ...SKERRIES[1]!, radius: 38 },
  { place: 'wreck', x: WRECK.x, z: WRECK.z, radius: 44 },
  { place: 'nest', ...STACK, radius: 24, from: STACK.top - 6, top: Infinity },
  { place: 'balloon', x: BALLOON.x, z: BALLOON.z, radius: 48, from: BALLOON.y - 14, top: Infinity },
  { place: 'plane', ...SUNK.plane, radius: 26, from: -Infinity, top: -8 },
  { place: 'chest', ...SUNK.chest, radius: 22, from: -Infinity, top: -8 },
  { place: 'ship', ...SUNK.ship, radius: 32, from: -Infinity, top: -8 },
  { place: 'fortress', ...SUNK.fortress, radius: 34, from: -Infinity, top: -6 },
  { place: 'summit', ...SUMMIT, radius: 26, from: SUMMIT.top - 5, top: SUMMIT.top + 12 },
  { place: 'space', x: 0, z: 0, radius: Infinity, from: SPACE, top: Infinity },
  { place: 'clouds', x: 0, z: 0, radius: Infinity, from: ABOVE, top: Infinity },
  { place: 'cabin', x: CABIN.x, z: CABIN.z, radius: 42 },
  // Its nets go far down.
  { place: 'farm', x: 166, z: 29, radius: 46, from: -Infinity },
  // Seen from the water, where the boats turn.
  { place: 'town', ...offshore(46), radius: 52 },
  { place: 'village', ...offshore(92), radius: 42 },
  // And from the air, right above the roofs.
  { place: 'town', ...offshore(46, 75), radius: 85, from: 1, top: 90 },
  { place: 'village', ...offshore(94.5, 65), radius: 60, from: 1, top: 90 },
  { place: 'lake', ...byDam(50, 0), radius: 105, from: LAKE.foot, top: LAKE.level + 60 },
  { place: 'resort', ...RESORT, radius: 120, from: 40, top: CLOUDS_AT },
];
/** From higher up than this, what is on the sea is too far away to be seen well. */
const SIGHT = 45;
/** The place that is here, if there is one. */
export const placeAt = (x: number, z: number, y = 0): Place | null =>
  NEAR.find(({ from = -5, top = SIGHT, ...one }) => y >= from && y <= top && Math.hypot(x - one.x, z - one.z) < one.radius)?.place ?? null;

/** The slip goes on under the sea, and is in the way for as long as the keel would touch it. */
const DRAUGHT = 2.2;
const slipReaches = slipTop - (slipHeight(slipTop) + DRAUGHT) / ((slipHeight(slipTop) - slipHeight(slipTop - 12)) / 12);
/** The small boats south of the quay, and the fishing boat north of it. */
const MOORED: readonly Block[] = [
  { x: MARINA.x, z: MARINA.z, top: 3.4 },
  { x: [TRAWLER.x - TRAWLER.long / 2, TRAWLER.x + TRAWLER.long / 2], z: [TRAWLER.z - TRAWLER.wide / 2, -20], top: TRAWLER.top },
];
const BLOCKS: readonly Block[] = [...QUAYS, ...MOORED, { x: [-5, 5], z: [slipReaches, slipTop] }];

/** Containers on the quay behind the crane, drawn by `yard`. */
export const STACKS: readonly { x: number; z: number; layers: readonly { colour: number; aside: number; turn: number }[] }[] = (() => {
  const rng = createRng('stacks');
  return [46, 53, 60, 72, 79].flatMap((x) => [-8, -5, 8, 11, 14, 30, 33].map((z) => (
    { x, z, layers: Array.from({ length: rng.int(0, 3) }, () => ({ colour: rng.pick([0, 1, 2, 3, 4]), aside: rng.next() * 0.12, turn: rng.next() * 0.8 })) }
  )));
})();
const LAYER = 2.59;
const RIDGE = 8.4;
const boxes = (x: number, z: number, layers: number, long = 3.1, wide = 1.3): Block => ({ x: [x - long, x + long], z: [z - wide, z + wide], top: QUAY + layers * LAYER });
const [SHED_X, , SHED_Z] = SHED_AT;
const [CRANE_X, , CRANE_Z] = CRANE_AT;
/** What is in the way of something that flies, with how high it is. Skerries are low, and it follows them: see `ground.ts`. */
const FLOWN_BLOCKS: readonly Block[] = [
  ...QUAYS.map((quay) => ({ ...quay, top: QUAY })),
  { x: [SHED_X, SHED_X + 16], z: [SHED_Z - 5.5, SHED_Z + 5.5], top: QUAY + RIDGE },
  // The two sheds further in.
  { x: [24.5, 35.5], z: [22, 38], top: QUAY + RIDGE }, { x: [-2, 14], z: [56.5, 67.5], top: QUAY + RIDGE },
  ...STACKS.filter(({ layers }) => layers.length > 0).map(({ x, z, layers }) => boxes(x, z, layers.length)),
  ...MOORED,
  ...QUARTER.map((site) => ({ x: [site.x - site.wide / 2 - 0.6, site.x + site.wide / 2 + 0.6] as const, z: [site.z - site.deep / 2 - 0.6, site.z + site.deep / 2 + 0.6] as const, top: topOfSite(site) })),
  { x: [TOWER.x - 2.7, TOWER.x + 2.7], z: [TOWER.z - 2.7, TOWER.z + 2.7], top: QUAY + TOWER.top },
  { x: [GREENHOUSE.x - GREENHOUSE.wide / 2, GREENHOUSE.x + GREENHOUSE.wide / 2], z: [GREENHOUSE.z - GREENHOUSE.deep / 2, GREENHOUSE.z + GREENHOUSE.deep / 2], top: QUAY + GREENHOUSE.high },
  boxes(25.5, 17.5, 1, 2.5, 2.2),
  boxes(27.1, 11, 2), boxes(27.4, 14.2, 1), boxes(35, 12, 1, 1.3, 3.1),
];
const FLOWN_ROUNDS: readonly Round[] = [
  { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius, foot: BALLOON.y, top: BALLOON.y + BALLOON.tall },
  STACK,
  SUMMIT,
  ...AFLOAT,
  { x: CABIN.x, z: CABIN.z, radius: 6, top: CABIN.top },
  { x: SKERRIES[0]!.x, z: SKERRIES[0]!.z, radius: 2.6, top: 20 },
  ...wreckRounds.map((round) => ({ ...round, top: 9.5 })),
  // The crane, and its jib as it stands when nobody uses it.
  { x: CRANE_X, z: CRANE_Z, radius: 4, top: 18 },
  ...[[3, 15.5], [6, 21.5], [9.5, 29.5]].map(([out, top]) => ({ x: CRANE_X - out! * 0.98, z: CRANE_Z - out! * 0.21, radius: 1.6, top })),
  { x: 7, z: 1.5, radius: 0.6, top: 11.2 }, { x: 19, z: 12, radius: 0.6, top: 11.2 },
];
/** Trees and small things on the island. All of them are inside `LAND`, so most of the fjord need not look at them. */
const FLOWN_ISLAND: readonly Round[] = [
  ...BIRCHES.map(([x, z, tall]) => ({ x, z, radius: tall * 0.3, top: QUAY + tall })),
  ...FIRS.map(({ x, y, z, tall }) => ({ x, z, radius: tall * 0.2, top: y + tall })),
  ...CABINS.map((cabin) => ({ x: cabin.x, z: cabin.z, radius: 5.5, top: topOfSite(cabin) })),
  { x: FLAG.x, z: FLAG.z, radius: 0.5, top: knollAt(FLAG.x, FLAG.z) + FLAG.high },
  { x: 42, z: 56, radius: 2, top: QUAY + 5.6 },
  // The masts in the marina, two rows of them.
  ...[97, 102, 107, 112].flatMap((z) => [35, 45].map((x) => ({ x, z, radius: 1, top: 11.5 }))),
];
/** It gets over an edge that is no higher than this. */
const STEP_UP = 0.6;
/** Without `y` it is asked for something that floats, and then everything is too high. */
const isWall = ({ top = Infinity, foot = -Infinity }: { top?: number; foot?: number }, y?: number): boolean => y === undefined || (y < top - STEP_UP && y > foot - TALL);
/** Everything that flies is at most this high itself. */
export const TALL = 5;

/** All blocks stand in here, so that most of the fjord need not look at each of them. */
const LAND: Block = {
  x: [Math.min(...FLOWN_BLOCKS.concat(BLOCKS).map(({ x }) => x[0])), Math.max(...FLOWN_BLOCKS.concat(BLOCKS).map(({ x }) => x[1]), ...KNOLLS.map(({ x, radius }) => x + radius))],
  z: [Math.min(...FLOWN_BLOCKS.concat(BLOCKS).map(({ z }) => z[0])), Math.max(...FLOWN_BLOCKS.concat(BLOCKS).map(({ z }) => z[1]))],
};
const isByQuay = (x: number, z: number, radius: number): boolean => x > LAND.x[0] - radius && x < LAND.x[1] + radius && z > LAND.z[0] - radius && z < LAND.z[1] + radius;

/** Leaves out nearly everything before `Math.hypot`, which is slow. This runs for hundreds of things in every step. */
const isNear = (dx: number, dz: number, reach: number): boolean => dx < reach && dx > -reach && dz < reach && dz > -reach;

/** The highest something here can go before it touches what hangs above it. */
export function ceilingAt(x: number, z: number, y: number, radius: number): number {
  const { x: atX, z: atZ, radius: wide, y: foot } = BALLOON;
  return y <= foot - TALL && Math.hypot(x - atX, z - atZ) < radius + wide ? foot - TALL : Infinity;
}

/** How high the highest thing is that is under something this wide, whose lower side is at `y`. */
export function floorAt(x: number, z: number, y: number, radius: number, there: readonly Round[] = []): number {
  let high = -Infinity;
  for (const one of isByQuay(x, z, radius) ? FLOWN_BLOCKS : []) {
    if (one.top! <= high || isWall(one, y)) continue;
    const dx = x - Math.max(one.x[0], Math.min(one.x[1], x));
    const dz = z - Math.max(one.z[0], Math.min(one.z[1], z));
    if (isNear(dx, dz, radius) && Math.hypot(dx, dz) < radius) high = one.top!;
  }
  for (const list of [FLOWN_ROUNDS, isByQuay(x, z, radius) ? FLOWN_ISLAND : [], there]) {
    for (const one of list) {
      if (!isNear(x - one.x, z - one.z, radius + one.radius)) continue;
      if (one.top === undefined || one.top <= high || isWall(one, y) || (one.foot !== undefined && y < one.foot)) continue;
      if (Math.hypot(x - one.x, z - one.z) < radius + one.radius) high = one.top;
    }
  }
  // The slip is a slope between the quays.
  return Math.abs(x) < 5 && z < slipTop ? Math.max(high, slipHeight(z)) : high;
}

export interface Push {
  x: number;
  z: number;
}

/** Back from the shore of the lake, straight out into it. */
function offBank(x: number, z: number, radius: number): Push | null {
  let [toX, toZ] = [x, z];
  for (let round = 0; round < 6; round += 1) {
    const lacks = radius - inLake(toX, toZ);
    if (lacks <= 1e-6) break;
    const [dx, dz] = [inLake(toX + 0.5, toZ) - inLake(toX - 0.5, toZ), inLake(toX, toZ + 0.5) - inLake(toX, toZ - 0.5)];
    const long = Math.hypot(dx, dz) || 1;
    toX += (dx / long) * lacks;
    toZ += (dz / long) * lacks;
  }
  return toX === x && toZ === z ? null : { x: toX - x, z: toZ - z };
}

/**
 * How far something round has to be moved to be clear of quays, skerries and
 * shore, and of what else is `there`. Nothing when it is clear. `y` is how high
 * something that flies is: it goes over what is lower. `far` is the edge of where it can go. Left out, that is
 * where a boat can go: the fjord, and the fairway under the bridge.
 */
export function pushOff(x: number, z: number, radius: number, there: readonly Round[] = [], y?: number, far?: (angle: number) => number): Push | null {
  // What floats on the lake in the mountains has only its banks and the dam around it.
  if (y === undefined && waterAt(x, z) > 0) return offBank(x, z, radius);
  const [blocks, rounds] = y === undefined ? [BLOCKS, ROUNDS] : [FLOWN_BLOCKS, FLOWN_ROUNDS];
  let [toX, toZ] = [x, z];
  // One push may lead into the next thing, as in a corner.
  for (let round = 0; round < 4; round += 1) {
    const [beforeX, beforeZ] = [toX, toZ];
    for (const block of isByQuay(toX, toZ, radius) ? blocks : []) {
      const nearX = Math.max(block.x[0], Math.min(block.x[1], toX));
      const nearZ = Math.max(block.z[0], Math.min(block.z[1], toZ));
      const dx = toX - nearX;
      const dz = toZ - nearZ;
      if (!isNear(dx, dz, radius) || !isWall(block, y)) continue;
      const away = Math.hypot(dx, dz);
      if (away >= radius) continue;
      if (away > 0) {
        toX = nearX + (dx / away) * radius;
        toZ = nearZ + (dz / away) * radius;
      } else {
        // The middle is inside: out by the shortest way.
        const ways = [[block.x[0] - radius, toZ], [block.x[1] + radius, toZ], [toX, block.z[0] - radius], [toX, block.z[1] + radius]] as const;
        [toX, toZ] = ways.reduce((best, way) => (Math.hypot(way[0] - toX, way[1] - toZ) < Math.hypot(best[0] - toX, best[1] - toZ) ? way : best));
      }
    }
    for (const list of [rounds, y !== undefined && isByQuay(toX, toZ, radius) ? FLOWN_ISLAND : [], there]) {
      for (const one of list) {
        const dx = toX - one.x;
        const dz = toZ - one.z;
        if (!isNear(dx, dz, radius + one.radius) || !isWall(one, y)) continue;
        const away = Math.hypot(dx, dz) || 0.001;
        if (away >= radius + one.radius) continue;
        toX = one.x + (dx / away) * (radius + one.radius);
        toZ = one.z + (dz / away) * (radius + one.radius);
      }
    }
    const out = Math.hypot(toX, toZ);
    const most = (far ?? edge)(Math.atan2(-toZ, toX)) - radius;
    if (out > most) {
      const way = far ? null : inFairway(toX, toZ);
      const lacks = way ? radius - way.inside : Infinity;
      // Back to where it is nearest: out in the fjord, or in the fairway.
      if (way && lacks > 0 && lacks < out - most) {
        const share = (way.wide - radius) / Math.hypot(toX - way.x, toZ - way.z);
        toX = way.x + (toX - way.x) * share;
        toZ = way.z + (toZ - way.z) * share;
      } else if (lacks > 0) {
        toX *= most / out;
        toZ *= most / out;
      }
    }
    if (toX === beforeX && toZ === beforeZ) break;
  }
  return toX === x && toZ === z ? null : { x: toX - x, z: toZ - z };
}

/** Higher than the mast of the tugboat and the nose of the rocket. */
const TALLEST = 13.5;
/** The other vehicles at their berths. */
export const mooredAt = (berth: number, long: number): Round => {
  const { x, z } = BERTHS[berth % BERTHS.length]!;
  return { x, z, radius: long / 2, top: TALLEST };
};
/** What is being built on the slip. */
export const ON_SLIP: Round = { x: 0, z: BUILD_AT, radius: 4, top: TALLEST };
