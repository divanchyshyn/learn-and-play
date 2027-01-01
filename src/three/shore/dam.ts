import { BufferAttribute, IcosahedronGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { createRng } from '../../maths';
import { drawnAt, ravineAt } from '../harbour/land';
import type { Lamp } from '../harbour/Lamps';
import { byDam, DAM_HALF, damAt, inLake, LAKE, shore } from '../harbour/places';
import { bar, cable, rod, skin } from '../shapes';
import type { Point } from '../shapes';
import { finish } from '../solid';
import type { Finish, Solid } from '../solid';

/** The dam in the mountains, and the way the water takes from there to the fjord. Where it is stands in `harbour/places.ts`. */

const concrete: Finish = { ...finish.painted('#a5a39a', 0.38), roughness: 0.92 };
const dark: Finish = { ...finish.painted('#6b6a65', 0.9), roughness: 0.95 };
const rail = finish.painted('#3d4548', 0.5);
const rock: Finish = { ...finish.painted('#5c5d59', 0.5), roughness: 0.95 };

/** Half the width of the opening in the crest that the water runs through, in so many gaps. */
export const SPILL = { half: 10.5, gaps: 3, under: 0.5 } as const;
/** Half the thickness of the dam at its crest. */
const HALF = 1.7;

const place = (up: number, aside: number, y: number): Point => {
  const { x, z } = byDam(up, aside);
  return [x, y, z];
};
/** Metres in from the sea. */
const metresAt = (x: number, z: number): number => Math.hypot(x, z) - shore(Math.atan2(-z, x));
const groundAt = (x: number, z: number): number => drawnAt(Math.atan2(-z, x), metresAt(x, z));

/** Where the water lies in the ravine, from the foot of the dam down to the fjord: points along it, with how steep it is there. */
export function stream(): { at: Point; white: number }[] {
  const points: { at: Point; white: number }[] = [];
  for (let up = -7; up > -150; up -= 2) {
    const { x, z } = byDam(up, 0);
    const metres = metresAt(x, z);
    // Over the highest of the ground across it, so that no corner of the land sticks up through it.
    const high = Math.max(...[-5, 0, 5].map((aside) => { const one = byDam(up, aside); return groundAt(one.x, one.z); }), ravineAt(Math.max(0, metres)));
    const last = points.at(-1);
    const y = Math.max(0.12, last ? Math.min(last.at[1], high + 0.5) : high + 0.5);
    points.push({ at: [x, y, z], white: last ? Math.min(1, (last.at[1] - y) / 1.1) : 1 });
    if (metres < -6) break;
  }
  return points;
}
/** Where falling water lands, and how much mist stands there. */
export const LANDS = (): { at: Point; much: number }[] => {
  const points = stream();
  const end = points.findLastIndex(({ white }) => white > 0.8);
  return [{ at: place(-11, 0, LAKE.foot + 1), much: 1 }, { at: points[Math.max(0, end)]!.at, much: 0.6 }];
};

/** A rock that no one has cut. */
function boulder(size: number, next: () => number): BufferGeometry {
  const shape = new IcosahedronGeometry(size, 1);
  const at = shape.getAttribute('position');
  const [a, b, c] = [next() * 6, next() * 6, next() * 6];
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const f = 1 + 0.2 * Math.sin((x / size) * 2.3 + a) + 0.16 * Math.sin((y / size) * 3.1 + b) + 0.14 * Math.sin((z / size) * 2.7 + c);
    at.setXYZ(i, x * f * 1.15, y * f * 0.8, z * f);
  }
  shape.computeVertexNormals();
  return shape.rotateY(next() * 6);
}

/** The dam with all that stands on it, and the rocks beside the water. */
export function dam(solid: Solid): readonly Lamp[] {
  const { crest, level, foot } = LAKE;
  const lamps: Lamp[] = [];
  const bottom = foot - 5;
  /** How thick it is on the side towards the fjord, which grows downwards. */
  const front = (y: number): number => HALF + 6.5 * ((crest - y) / (crest - bottom)) ** 1.5;
  const wall = (from: number, to: number, top: number, steps: number): void => {
    // Front, top and back in one go.
    const outline: readonly (readonly [number, number])[] = [...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [-front(bottom + (top - bottom) * t), bottom + (top - bottom) * t] as const)];
    solid.add(skin((u, v, out) => {
      const aside = from + (to - from) * u;
      const [off, y] = outline[Math.round(v * (outline.length - 1))]!;
      out.set(...place(damAt(aside) + off, aside, y));
    }, steps, outline.length - 1), concrete);
    solid.add(skin((u, v, out) => {
      const aside = from + (to - from) * u;
      out.set(...place(damAt(aside) + HALF * (v * 2 - 1), aside, top));
    }, steps, 1), concrete);
    solid.add(skin((u, v, out) => {
      const aside = from + (to - from) * u;
      out.set(...place(damAt(aside) + HALF, aside, top + (level - 4 - top) * v));
    }, steps, 1), concrete);
  };
  const { half, gaps, under } = SPILL;
  wall(-DAM_HALF - 3, -half, crest, 14);
  wall(half, DAM_HALF + 3, crest, 14);
  wall(-half, half, level - under, 8);
  // Pillars between the gaps, with the walkway on top of them.
  for (let i = 0; i <= gaps; i += 1) {
    const aside = -half + (i / gaps) * half * 2;
    const turn = Math.atan2(LAKE.way[0], LAKE.way[1]);
    solid.add(bar(1, crest - level + under + 0.1, HALF * 2 + 1.4).rotateY(turn).translate(...place(damAt(aside) - 0.5, aside, (crest + level - under) / 2)), concrete);
  }
  solid.add(skin((u, v, out) => { const aside = -half + half * 2 * u; out.set(...place(damAt(aside) + HALF * (v * 2 - 1), aside, crest + 0.06)); }, 8, 1), concrete);
  solid.add(skin((u, v, out) => { const aside = -half + half * 2 * u; out.set(...place(damAt(aside) - HALF, aside, crest - 0.7 + 0.76 * v)); }, 8, 1), dark);
  solid.add(skin((u, v, out) => { const aside = -half + half * 2 * u; out.set(...place(damAt(aside) + HALF, aside, crest + 0.06 - 0.76 * v)); }, 8, 1), dark);
  // A ledge along the top of the front, which draws a line of shadow.
  for (const side of [-1, 1]) solid.add(cable(Array.from({ length: 7 }, (_, i) => { const aside = side * (half + ((DAM_HALF - half) * i) / 6); return place(damAt(aside) - HALF - 0.15, aside, crest - 0.35); }), 0.4, 14, 4), dark);
  // The railings.
  for (const off of [-HALF + 0.15, HALF - 0.15]) {
    for (const high of [0.55, 1.1]) solid.add(cable(Array.from({ length: 13 }, (_, i) => { const aside = -DAM_HALF + (DAM_HALF / 6) * i; return place(damAt(aside) + off, aside, crest + high); }), 0.045, 26, 3), rail);
    for (let aside = -DAM_HALF; aside <= DAM_HALF; aside += 4) solid.add(rod(place(damAt(aside) + off, aside, crest), place(damAt(aside) + off, aside, crest + 1.1), 0.05, 3), rail);
  }
  for (const aside of [-40, -24, 24, 40]) {
    const [x, y, z] = place(damAt(aside) + HALF - 0.3, aside, crest);
    solid.add(rod([x, y, z], [x, y + 4.2, z], 0.08, 5), rail);
    lamps.push({ at: [x, y + 4.3, z], colour: '#ffcf8f' });
  }
  const rng = createRng('ravine');
  for (const { at: [x, , z], white } of stream().filter((_, i) => i % 2 === 1)) {
    if (metresAt(x, z) < 0) continue;
    for (const side of [-1, 1]) {
      const size = 0.7 + rng.next() * (1.3 + white * 1.2);
      const off = side * (5.6 + rng.next() * 4);
      const [px, pz] = [x - off * LAKE.way[1], z + off * LAKE.way[0]];
      solid.add(boulder(size, rng.next).translate(px, groundAt(px, pz) + size * 0.25, pz), rock);
    }
  }
  return lamps;
}

/** A corner of moving water: metres along it, how far to the side from -1 to 1, how white it is, and how fast it runs. */
const flowing = (shape: BufferGeometry, flow: (i: number) => readonly [number, number, number, number]): BufferGeometry => {
  const { count } = shape.getAttribute('position');
  shape.setAttribute('flow', new BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => flow(Math.floor(i / 4))[i % 4]!), 4));
  return shape;
};
const ACROSS = 6;
/** The water that falls from the dam, and the stream below it. */
export function water(): BufferGeometry[] {
  const { level, foot } = LAKE;
  const falls = 18;
  const drop = level - SPILL.under - foot;
  const pieces = Array.from({ length: SPILL.gaps }, (_, gap) => {
    const wide = (SPILL.half * 2) / SPILL.gaps - 1;
    const middle = -SPILL.half + (gap + 0.5) * ((SPILL.half * 2) / SPILL.gaps);
    const shape = skin((u, v, out) => {
      const t = v * v;
      // It comes over the edge, and then falls free, wider and wider.
      const aside = middle + (u - 0.5) * wide * (1 + t * 0.25);
      const along = v < 0.08 ? HALF * (1 - (v / 0.08) * 2) : -HALF - 7.6 * Math.sqrt((v - 0.08) / 0.92) * 0.98;
      const y = v < 0.08 ? level + 0.02 : level - drop * ((v - 0.08) / 0.92) ** 1.1 - 0.02;
      out.set(...place(damAt(aside) + along, aside, y));
    }, ACROSS, falls);
    return flowing(shape, (i) => { const v = (i % (falls + 1)) / falls; return [v * drop * 1.05, (Math.floor(i / (falls + 1)) / ACROSS) * 2 - 1, Math.min(1, v * 6), 1]; });
  });
  const points = stream();
  let long = 0;
  const lengths = points.map(({ at }, i) => (long += i ? Math.hypot(...at.map((value, k) => value - points[i - 1]!.at[k]!)) : 0));
  const shape = skin((u, v, out) => {
    const i = Math.round(v * (points.length - 1));
    const [x, y, z] = points[i]!.at;
    const off = (u - 0.5) * 2 * (i < 5 ? 9 - i * 0.6 : 5.6);
    out.set(x - off * LAKE.way[1], y, z + off * LAKE.way[0]);
  }, ACROSS, points.length - 1);
  pieces.push(flowing(shape, (i) => { const k = i % points.length; return [lengths[k]!, (Math.floor(i / points.length) / ACROSS) * 2 - 1, Math.max(points[k]!.white, k < 4 ? 0.9 - k * 0.15 : 0.22), 0.45]; }));
  return pieces;
}

/** The lake lies flat, and goes in under its banks. */
export function surface(): BufferGeometry {
  const { level, long } = LAKE;
  const middle = long / 2 - 10;
  const isIn = (up: number, aside: number): boolean => { const { x, z } = byDam(up, aside); return up > damAt(aside) + 1 && inLake(x, z) > -9; };
  const around = 48;
  const edge = Array.from({ length: around }, (_, i) => {
    const [cos, sin] = [Math.cos((i / around) * Math.PI * 2), Math.sin((i / around) * Math.PI * 2)];
    let near = 0;
    let far: number = long;
    while (far - near > 0.1) {
      const half = (near + far) / 2;
      if (isIn(middle + cos * half, sin * half)) near = half;
      else far = half;
    }
    return [middle + cos * near, sin * near] as const;
  });
  return skin((u, v, out) => {
    const [up, aside] = edge[Math.round((1 - u) * around) % around]!;
    out.set(...place(middle + (up - middle) * (1 - v), aside * (1 - v), level));
  }, around, 1);
}
