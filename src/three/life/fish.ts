import { BufferAttribute, BufferGeometry, Color } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skin } from '../shapes';
import type { Point } from '../shapes';

/**
 * Fish built from cross-sections and fins. Everything is measured in lengths of
 * the fish: the nose is at x = 0.5, the end of the tail at -0.5, y points up and
 * z to its right.
 */
export interface Species {
  /** Along the fish: where, half the width, and how far it reaches up and down. */
  body: readonly (readonly [at: number, half: number, up: number, down: number])[];
  /** The skin. `high` runs from -1 under the belly to 1 along the back. */
  paint: (x: number, high: number) => Color;
  fins: readonly Fin[];
  eye: { at: Point; radius: number; ring: string };
}

/** The front and the back edge, from the root to the tip. */
export interface Fin {
  lead: readonly [Point, Point, Point];
  trail: readonly [Point, Point, Point];
  colour: string;
  /** There is one on each side. */
  pair?: boolean;
}

const known = new Map<string, Color>();
const colourOf = (colour: string | Color): Color => {
  if (typeof colour !== 'string') return colour;
  const found = known.get(colour) ?? new Color(colour);
  known.set(colour, found);
  return found;
};
export const mix = (a: string | Color, b: string | Color, share: number): Color => colourOf(a).clone().lerp(colourOf(b), Math.min(1, Math.max(0, share)));
export const step = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const chance = (x: number, y: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Soft blotches, 0 to 1, about one for every unit. */
export function blotches(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [s, t] = [step(0, 1, x - i), step(0, 1, y - j)];
  const row = (k: number): number => chance(i, k) * (1 - s) + chance(i + 1, k) * s;
  return row(j) * (1 - t) + row(j + 1) * t;
}
/** A line along the side, and the edge of the gill cover. */
const line = (high: number, at: number, wide: number): number => 1 - step(wide * 0.4, wide, Math.abs(high - at));
const gill = (x: number, high: number, at: number): number =>
  (1 - step(0.004, 0.012, Math.abs(x - at - 0.05 * (high + 0.1) ** 2))) * (1 - step(0.45, 0.62, Math.abs(high + 0.1)));

/** An upright fin in the middle: where it starts and ends, how high the back is there, and its tip. */
export const sail = (at: readonly [number, number], root: readonly [number, number], [x, y]: readonly [number, number], colour: string): Fin => ({
  lead: [[at[0], root[0], 0], [at[0] + (x - at[0]) * 0.42, root[0] + (y - root[0]) * 0.62, 0], [x, y, 0]],
  trail: [[at[1], root[1], 0], [at[1] + (x - at[1]) * 0.55, root[1] + (y - root[1]) * 0.42, 0], [x, y, 0]],
  colour,
});
/** Both halves of the tail. */
const tail = (root: number, notch: number, [x, y]: readonly [number, number], stock: number, colour: string): Fin[] => [1, -1].map((side) => ({
  lead: [[root, side * stock, 0], [root + (x - root) * 0.5, side * y * 0.6, 0], [x, side * y, 0]],
  trail: [[notch, 0, 0], [notch + (x - notch) * 0.35, side * y * 0.5, 0], [x, side * y, 0]],
  colour,
}));
export const breast = (x: number, y: number, z: number, long: number, colour: string): Fin => ({
  lead: [[x, y, z], [x - long * 0.45, y - long * 0.05, z + long * 0.38], [x - long, y - long * 0.3, z + long * 0.5]],
  trail: [[x - 0.012, y - long * 0.32, z], [x - long * 0.5, y - long * 0.4, z + long * 0.3], [x - long, y - long * 0.3, z + long * 0.5]],
  pair: true,
  colour,
});

const cod: Species = {
  body: [
    [-0.42, 0.006, 0.024, 0.024], [-0.3, 0.02, 0.042, 0.042], [-0.12, 0.052, 0.085, 0.08], [0.08, 0.074, 0.118, 0.112],
    [0.24, 0.078, 0.102, 0.108], [0.36, 0.066, 0.062, 0.085], [0.45, 0.042, 0.024, 0.062], [0.488, 0.022, -0.006, 0.046], [0.5, 0.002, -0.026, 0.032],
  ],
  paint: (x, high) => {
    const spotted = step(0.5, 0.72, blotches(x * 38, high * 7));
    const plain = mix(mix('#d9d6c8', '#a19a78', step(-0.55, 0.05, high)), '#5f5738', step(0.05, 0.75, high) * 0.7 + spotted * step(-0.3, 0.2, high) * 0.4);
    const lined = mix(plain, '#e6e2d0', x < 0.28 ? 0.8 * line(high, 0.18 + 0.34 * step(-0.05, 0.22, x), 0.13) : 0);
    return mix(lined, '#3c3722', 0.7 * gill(x, high, 0.285));
  },
  fins: [
    sail([0.2, 0.06], [0.095, 0.11], [0.09, 0.185], '#6b6344'),
    sail([0.04, -0.14], [0.112, 0.072], [-0.06, 0.158], '#6b6344'),
    sail([-0.155, -0.31], [0.068, 0.036], [-0.26, 0.105], '#6b6344'),
    sail([0, -0.14], [-0.095, -0.065], [-0.1, -0.15], '#8b8464'),
    sail([-0.155, -0.31], [-0.06, -0.034], [-0.255, -0.1], '#8b8464'),
    ...tail(-0.4, -0.475, [-0.5, 0.078], 0.02, '#6b6344'),
    breast(0.24, 0, 0.074, 0.11, '#85805f'),
  ],
  eye: { at: [0.415, 0.004, 0.05], radius: 0.015, ring: '#94803f' },
};

const saithe: Species = {
  body: [
    [-0.4, 0.006, 0.02, 0.02], [-0.28, 0.02, 0.038, 0.038], [-0.1, 0.048, 0.078, 0.078], [0.08, 0.064, 0.105, 0.105],
    [0.24, 0.066, 0.092, 0.092], [0.38, 0.05, 0.056, 0.064], [0.46, 0.028, 0.024, 0.042], [0.5, 0.002, -0.008, 0.014],
  ],
  paint: (x, high) => {
    const plain = mix(mix('#d3d9d8', '#8d9b9b', step(-0.4, 0.1, high)), '#263630', step(0.1, 0.5, high));
    return mix(mix(plain, '#dfe5e2', x < 0.3 ? 0.85 * line(high, 0.16, 0.12) : 0), '#1d2724', 0.6 * gill(x, high, 0.3));
  },
  fins: [
    sail([0.2, 0.09], [0.088, 0.1], [0.115, 0.175], '#2f3e38'),
    sail([0.07, -0.12], [0.1, 0.07], [-0.03, 0.148], '#2f3e38'),
    sail([-0.135, -0.29], [0.064, 0.034], [-0.22, 0.1], '#2f3e38'),
    sail([0.06, -0.12], [-0.1, -0.07], [-0.02, -0.142], '#93a09f'),
    sail([-0.135, -0.29], [-0.062, -0.034], [-0.22, -0.095], '#93a09f'),
    ...tail(-0.38, -0.44, [-0.5, 0.105], 0.018, '#2f3e38'),
    breast(0.24, -0.01, 0.062, 0.1, '#5a6966'),
  ],
  eye: { at: [0.42, 0.012, 0.038], radius: 0.014, ring: '#8f9a97' },
};

const salmon: Species = {
  body: [
    [-0.4, 0.007, 0.034, 0.034], [-0.28, 0.02, 0.046, 0.046], [-0.1, 0.044, 0.078, 0.08], [0.08, 0.058, 0.1, 0.1],
    [0.24, 0.058, 0.088, 0.09], [0.38, 0.044, 0.054, 0.062], [0.46, 0.026, 0.022, 0.04], [0.5, 0.002, -0.01, 0.014],
  ],
  paint: (x, high) => {
    const spots = step(0.68, 0.8, blotches(x * 62, high * 12)) * step(0.05, 0.25, high);
    const plain = mix(mix('#e4e8e8', '#aeb9bd', step(-0.4, 0.15, high)), '#3e5660', step(0.2, 0.62, high));
    return mix(plain, '#12181b', Math.max(spots, 0.5 * gill(x, high, 0.31)));
  },
  fins: [
    sail([0.16, 0], [0.09, 0.09], [0.06, 0.168], '#46585f'),
    sail([-0.22, -0.25], [0.052, 0.046], [-0.265, 0.075], '#46585f'),
    sail([-0.14, -0.27], [-0.068, -0.046], [-0.24, -0.12], '#8b989c'),
    ...tail(-0.38, -0.47, [-0.5, 0.108], 0.032, '#3a4a51'),
    breast(0.28, -0.055, 0.046, 0.1, '#7c8a8f'),
    { ...breast(0.05, -0.085, 0.022, 0.07, '#9aa7ab') },
  ],
  eye: { at: [0.42, 0.012, 0.035], radius: 0.011, ring: '#a39c78' },
};

const FINLETS = [-0.19, -0.222, -0.254, -0.284, -0.312, -0.338];
const tuna: Species = {
  body: [
    [-0.42, 0.012, 0.01, 0.01], [-0.36, 0.02, 0.02, 0.02], [-0.24, 0.048, 0.062, 0.062], [-0.06, 0.09, 0.118, 0.118],
    [0.1, 0.108, 0.14, 0.14], [0.24, 0.1, 0.122, 0.126], [0.38, 0.066, 0.072, 0.086], [0.46, 0.034, 0.022, 0.054], [0.5, 0.002, -0.022, 0.026],
  ],
  paint: (x, high) => {
    const plain = mix(mix('#dfe4e7', '#a3b0ba', step(-0.6, 0.15, high)), '#14233c', step(0.2, 0.5, high));
    return mix(plain, '#1c2838', 0.6 * gill(x, high, 0.285));
  },
  fins: [
    sail([0.21, 0.02], [0.122, 0.13], [0.16, 0.2], '#22324a'),
    sail([0, -0.1], [0.13, 0.1], [-0.13, 0.24], '#5d5a3c'),
    sail([-0.05, -0.14], [-0.115, -0.09], [-0.17, -0.22], '#8f8a5a'),
    ...FINLETS.flatMap((x) => [1, -1].map((side) => {
      const at = 0.09 + (x + 0.19) * 0.42;
      return sail([x, x - 0.016], [side * at, side * (at - 0.006)], [x - 0.028, side * (at + 0.022)], '#c8a02c');
    })),
    ...tail(-0.4, -0.435, [-0.5, 0.155], 0.008, '#1b2a42'),
    breast(0.25, -0.01, 0.094, 0.18, '#24344c'),
  ],
  eye: { at: [0.41, 0.012, 0.055], radius: 0.013, ring: '#8d989e' },
};

/** Between the sections given, smooth like a batten, and never outside them. */
function between(body: Species['body'], x: number, column: 1 | 2 | 3): number {
  let i = 0;
  while (i < body.length - 2 && x > body[i + 1]![0]) i += 1;
  const slope = (k: number): number => (k < 0 || k > body.length - 2 ? 0 : (body[k + 1]![column] - body[k]![column]) / (body[k + 1]![0] - body[k]![0]));
  const [before, here, after] = [slope(i - 1), slope(i), slope(i + 1)];
  const tangent = (a: number, b: number): number => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  const [p, q] = [body[i]!, body[i + 1]!];
  const wide = q[0] - p[0];
  const t = Math.min(1, Math.max(0, (x - p[0]) / wide));
  const m1 = (i === 0 ? here : tangent(before, here)) * wide;
  const m2 = (i === body.length - 2 ? here : tangent(here, after)) * wide;
  return (2 * t ** 3 - 3 * t * t + 1) * p[column] + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * q[column] + (t ** 3 - t * t) * m2;
}

function coloured(geometry: BufferGeometry, read: (i: number) => Color): BufferGeometry {
  const { count } = geometry.getAttribute('position');
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) read(i).toArray(colours, i * 3);
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  return geometry;
}

/** The same curve through three points as a quadratic one. */
const curve = ([a, b, c]: Fin['lead'], t: number, axis: 0 | 1 | 2): number => {
  const middle = 2 * b[axis] - (a[axis] + c[axis]) / 2;
  return a[axis] * (1 - t) ** 2 + middle * 2 * t * (1 - t) + c[axis] * t * t;
};

/** One animal, one metre long, with its colours in the corners. Few rings make a small one that is far away. */
export function build({ body, paint, fins, eye }: Species, rings = 56, around = 22): BufferGeometry {
  const far = rings < 20;
  const [along, across] = far ? [3, 2] : [7, 5];
  const [first, last] = [body[0]![0], body.at(-1)![0]];
  const trunk = skin((u, v, out) => {
    const x = first + (last - first) * u;
    const angle = v * Math.PI * 2;
    const [up, down] = [between(body, x, 2), between(body, x, 3)];
    // From the belly and round, so that the seam is under it.
    out.set(x, (up - down) / 2 - (Math.cos(angle) * (up + down)) / 2, Math.sin(angle) * between(body, x, 1));
  }, rings, around);
  coloured(trunk, (i) => paint(first + (last - first) * (Math.floor(i / (around + 1)) / rings), -Math.cos(((i % (around + 1)) / around) * Math.PI * 2)));
  const pieces = [trunk];
  for (const { lead, trail, colour, pair } of fins) {
    for (const side of pair ? [1, -1] : [1]) {
      const fin = skin((u, v, out) => {
        const at = (axis: 0 | 1 | 2): number => curve(trail, u, axis) * (1 - v) + curve(lead, u, axis) * v;
        out.set(at(0), at(1), at(2) * side);
      }, along, across);
      // Lighter towards the edge, where it is thin, and with rays.
      pieces.push(coloured(fin, (i) => mix(colour, '#d8d2bd', (Math.floor(i / (across + 1)) / along) * 0.25 + (i % 2) * 0.08)));
    }
  }
  const ball = (radius: number, [x, y, z]: Point, colour: string): BufferGeometry => coloured(skin((u, v, out) => {
    const [polar, angle] = [u * Math.PI, v * Math.PI * 2];
    out.set(x - Math.cos(polar) * radius, y - Math.cos(angle) * Math.sin(polar) * radius, z + Math.sin(angle) * Math.sin(polar) * radius);
  }, far ? 3 : 8, far ? 5 : 10), () => colourOf(colour));
  for (const side of [1, -1]) {
    const [x, y, z] = eye.at;
    pieces.push(ball(eye.radius, [x, y, z * side], eye.ring), ball(eye.radius * 0.78, [x + eye.radius * 0.06, y, (z + eye.radius * 0.36) * side], '#050506'));
  }
  return mergeGeometries(pieces);
}

/** A cod that is landed, with few corners. It lies as it is, one metre long. */
export const landedCod = (): BufferGeometry => build(cod, 14, 8);

const SPECIES = { cod, saithe, salmon, tuna };
const built = new Map<string, BufferGeometry>();

/** The fish that weigh this much, in the order they are mixed. */
export function fishOf(weight: number, place: number): BufferGeometry {
  const sorts: (keyof typeof SPECIES)[] = weight > 32 ? ['tuna'] : weight > 14 ? ['cod', 'salmon'] : ['cod', 'saithe', 'salmon'];
  const name = sorts[place % sorts.length]!;
  const made = built.get(name) ?? build(SPECIES[name]);
  built.set(name, made);
  return made;
}

/** Metres. Eight times the weight is twice the length. The heaviest one is as long as there is room for. */
export const lengthOf = (weight: number, heaviest: number): number => Math.min(0.72, 1.75 / Math.cbrt(heaviest)) * Math.cbrt(weight);
