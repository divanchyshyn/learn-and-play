import { BufferAttribute } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../maths';
import { finish, fishingBoat, paint, Solid } from '../../three';
import type { Finish, Point } from '../../three';
import { bar, beam, box, cable, pipe, rod, skin, turned } from '../../three/shapes';

/** Seen from the side: x along the boat with the bow at +x, z towards the player, and the surface at y = 0. */

/** The front of the water, as if the lens were half under. */
export const FRONT = 0.45;
export const FLOOR = -4.75;
export const BACK = -9;
/** The beam the catch hangs from, outside the side of the boat. */
export const BEAM = { y: 2.75, z: -0.1, half: 1.8, x: -0.95 } as const;
/** The scale that carries the beam, and the board with the order. */
export const DISPLAY: Point = [BEAM.x, 3.42, BEAM.z + 0.12];
export const BOARD: Point = [2.02, 2.92, -0.62];
/** The middle of the boat. */
export const MIDDLE = -1.6;

const steel = finish.steel;
const dark = finish.darkSteel;
const yellow = finish.painted(paint.safetyYellow, 0.4);
const board = (colour: string): Finish => ({ colour, roughness: 0.95, metalness: 0, wear: 0 });

/** The weighing gear on the boat: two davits reach out over the side, and carry the scale. */
export function weighingGear(): BufferGeometry {
  const solid = new Solid();
  const side = MIDDLE + 0.72;
  for (const x of [BEAM.x - 1.25, BEAM.x + 1.25]) {
    solid.add(box(0.11, 3.5, 0.13, 0.02).translate(x, 2.05, side), yellow).add(box(0.24, 0.06, 0.16, 0.01).translate(x, 0.36, side), dark);
    solid.add(beam([x, 3.76, side - 0.06], [x, 3.76, BEAM.z + 0.1], 0.1, 0.12), yellow).add(rod([x, 3.1, side + 0.04], [x, 3.7, BEAM.z - 0.32], 0.035), steel);
    solid.add(rod([x - 0.07, 3.76, BEAM.z], [x + 0.07, 3.76, BEAM.z], 0.09, 14), dark);
  }
  solid.add(box(2.7, 0.12, 0.12, 0.02).translate(BEAM.x, 3.86, BEAM.z), yellow);
  // The scale: a black display in a yellow case.
  solid.add(box(2.02, 0.74, 0.16, 0.05).translate(DISPLAY[0], DISPLAY[1], BEAM.z), yellow).add(box(1.84, 0.58, 0.04, 0.02).translate(DISPLAY[0], DISPLAY[1], BEAM.z + 0.08), board('#05090c'));
  // The board with the order, on two frames from the roof.
  for (const x of [1.35, 1.7]) solid.add(rod([x, 2.05, MIDDLE + 0.45], [x + 0.2, 2.75, BOARD[2] - 0.08], 0.028), dark);
  solid.add(box(2.24, 0.72, 0.06, 0.03).translate(BOARD[0], BOARD[1], BOARD[2] - 0.05), yellow).add(box(2.12, 0.6, 0.04, 0.02).translate(BOARD[0], BOARD[1], BOARD[2] - 0.025), board('#0b3a30'));
  return solid.build();
}

/** The beam the catch hangs from, under the scale. It moves with the weight, so its rods go up into the scale. */
export function rail(): BufferGeometry {
  const solid = new Solid();
  for (const x of [-0.6, 0.6]) solid.add(rod([BEAM.x + x, 3.36, BEAM.z], [BEAM.x + x * 1.9, BEAM.y, BEAM.z], 0.016, 6), steel);
  solid.add(rod([BEAM.x - BEAM.half, BEAM.y, BEAM.z], [BEAM.x + BEAM.half, BEAM.y, BEAM.z], 0.045, 10), steel);
  for (let i = -4; i <= 4; i += 1) solid.add(cable([[0, 0.02, 0], [0.05, -0.08, 0], [0, -0.13, 0], [-0.05, -0.08, 0]], 0.012, 10, 5).translate(BEAM.x + i * 0.425, BEAM.y - 0.03, BEAM.z), dark);
  for (const x of [-1, 1]) solid.add(turned([[-0.05, 0], [-0.05, 0.08], [0.05, 0.08], [0.05, 0]], 14).rotateZ(Math.PI / 2).translate(BEAM.x + x * BEAM.half, BEAM.y, BEAM.z), yellow);
  return solid.build();
}

/** The scale with two sides: how far out each side hangs, where the arm turns, and the bars that things hang from. */
export const SIDES = { out: 1.28, pivot: 3.02, bar: 2.42, half: 0.84 } as const;

/** The arm, turning around the origin, with a pointer that hangs straight down when it is level. */
export function arm(): BufferGeometry {
  const solid = new Solid();
  for (const z of [-0.05, 0.05]) solid.add(beam([-SIDES.out - 0.1, 0, z], [SIDES.out + 0.1, 0, z], 0.09, 0.03), yellow);
  solid.add(rod([0, 0, -0.13], [0, 0, 0.13], 0.075, 16), dark).add(beam([0, 0, 0.1], [0, -0.5, 0.1], 0.035, 0.015), finish.painted('#a5301e', 0.1));
  for (const x of [-SIDES.out, SIDES.out]) solid.add(rod([x, 0, -0.09], [x, 0, 0.09], 0.05, 12), dark);
  return solid.build();
}
/** What hangs under the middle and stands still, for the pointer to point at. */
export function plumb(): BufferGeometry {
  const solid = new Solid().add(box(0.13, 0.36, 0.05, 0.01).translate(0, 0.16, -0.1), yellow);
  for (const x of [-0.16, 0.16]) solid.add(rod([x, -0.56, 0.1], [x * 0.35, -0.56, 0.1], 0.014, 6), finish.painted('#e8e6dc', 0.1));
  return solid.build();
}
/** One of the bars, with its two rods up to the arm. The bar is at y = 0. */
export function sideBar(): BufferGeometry {
  const { half, pivot, bar: at } = SIDES;
  const solid = new Solid().add(rod([-half, 0, 0], [half, 0, 0], 0.04, 10), steel);
  for (const x of [-half * 0.75, half * 0.75]) solid.add(rod([0, pivot - at, 0], [x, 0, 0], 0.014, 6), steel);
  for (let i = -2; i <= 2; i += 1) solid.add(cable([[0, 0.02, 0], [0.05, -0.08, 0], [0, -0.13, 0], [-0.05, -0.08, 0]], 0.012, 10, 5).translate(i * 0.34, -0.03, 0), dark);
  return solid.build();
}

/** Width and height of the crate, and how far its middle is below what it hangs from. */
export const CRATE = { wide: 0.78, high: 0.62, down: 0.66 } as const;
/** A crate that is nailed shut and strapped, hanging from the origin. */
export function crate(): BufferGeometry {
  const solid = new Solid();
  const { wide, high, down } = CRATE;
  const deep = 0.56;
  const planks = ['#8d7350', '#7f6546', '#96794f', '#86704e'];
  solid.add(box(wide - 0.05, high - 0.05, deep - 0.05, 0.01).translate(0, -down, 0), { ...finish.timber, colour: '#54432e' });
  for (let i = 0; i < 4; i += 1) {
    const y = -down + high * ((i + 0.5) / 4 - 0.5);
    for (const z of [-1, 1]) solid.add(box(wide, high / 4 - 0.012, 0.03, 0.006).translate(0, y, z * (deep / 2 - 0.01)), { ...finish.timber, colour: planks[i]! });
    for (const x of [-1, 1]) solid.add(box(0.03, high / 4 - 0.012, deep - 0.04, 0.006).translate(x * (wide / 2 - 0.014), y, 0), { ...finish.timber, colour: planks[3 - i]! });
    const z = deep * ((i + 0.5) / 4 - 0.5);
    solid.add(box(wide, 0.03, deep / 4 - 0.01, 0.006).translate(0, -down + high / 2, z), { ...finish.timber, colour: planks[(i + 1) % 4]! });
  }
  // Steel straps all around, with a seal where they are closed.
  for (const x of [-0.26, 0.26]) {
    for (const z of [-1, 1]) solid.add(bar(0.05, high + 0.04, 0.008).translate(x, -down, z * (deep / 2 + 0.008)), steel);
    for (const y of [-1, 1]) solid.add(bar(0.05, 0.008, deep + 0.03).translate(x, -down + y * (high / 2 + 0.018), 0), steel);
    solid.add(box(0.09, 0.06, 0.03, 0.008).translate(x, -down + high / 2 - 0.07, deep / 2 + 0.02), finish.painted('#a5301e', 0.2));
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) solid.add(rod([0, -0.08, 0], [x * 0.3, -down + high / 2 + 0.02, z * 0.2], 0.012, 5), dark);
  solid.add(turned([[-0.014, 0.045], [0, 0.06], [0.014, 0.045], [0, 0.03], [-0.014, 0.045]], 14).rotateX(Math.PI / 2).translate(0, -0.06, 0), steel);
  return solid.build();
}

/** Where each of the fish of 1 kg hangs, as its nose seen from the middle of the beam: rows of ten, parted in fives. */
export const looseAt = (i: number): readonly [x: number, y: number, z: number] => {
  const place = i % 10;
  return [(place - 4.5) * 0.345 + (place < 5 ? -0.09 : 0.09), i < 10 ? -0.2 : -1.14, i < 10 ? 0.06 : -0.08];
};
/** The lines they hang on. */
export function ropes(count: number): BufferGeometry {
  const solid = new Solid();
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = looseAt(i);
    solid.add(rod([x, 0, z * 0.4], [x, y, z], 0.007, 4), board('#cfcdbf'));
  }
  return solid.build();
}

export const boat = (): BufferGeometry => mergeGeometries([fishingBoat(true).translate(0, 0, MIDDLE), weighingGear()]);

/** Tells how much each corner sways. Nothing does, unless it says so. */
function swaying(geometry: BufferGeometry, by: (y: number) => number = () => 0): BufferGeometry {
  const at = geometry.getAttribute('position');
  geometry.setAttribute('sway', new BufferAttribute(Float32Array.from({ length: at.count }, (_, i) => by(at.getY(i))), 1));
  return geometry;
}

const WIDE = 44;
/** The bottom: a trough of sand, higher at the sides and far away. */
const ground = (x: number, z: number): number => FLOOR + 0.12 * Math.sin(x * 1.1 + z) * Math.sin(z * 0.9 + 1) + 0.035 * Math.max(0, -z - 2) ** 1.4 + 0.07 * Math.max(0, Math.abs(x) - 3.4) ** 1.3;

export function sand(): BufferGeometry {
  const deep = FRONT - BACK + 0.5;
  const solid = new Solid();
  solid.add(skin((u, v, out) => {
    // Finest at the front and in the middle.
    const [x, z] = [Math.sign(u - 0.5) * (Math.abs(u - 0.5) * 2) ** 1.4 * (WIDE / 2), FRONT - v ** 1.3 * deep];
    out.set(x, ground(x, z), z);
  }, 120, 30), finish.painted('#b39c72', 0.3));
  // Cut off at the front, with layers in the cut.
  for (const [top, bottom, colour] of [[0, 0.22, '#8d7752'], [0.22, 0.6, '#6b5a42'], [0.6, 6, '#43392e']] as const) {
    solid.add(skin((u, v, out) => {
      const x = (u - 0.5) * WIDE;
      out.set(x, ground(x, FRONT) - (bottom + (top - bottom) * v), FRONT);
    }, 110, 1), finish.painted(colour, 0.6));
  }
  return swaying(solid.build());
}

/** A stone that no other is like. */
function stone(r: number, next: () => number): BufferGeometry {
  const [a, b, c, flat] = [next() * 9, next() * 9, next() * 9, 0.55 + next() * 0.3];
  return skin((u, v, out) => {
    const [polar, angle] = [u * Math.PI, v * Math.PI * 2];
    const [x, y, z] = [Math.sin(polar) * Math.cos(angle), -Math.cos(polar), Math.sin(polar) * Math.sin(angle)];
    const lump = 1 + 0.17 * Math.sin(x * 2.6 + a) * Math.cos(z * 2.3 + b) + 0.1 * Math.sin(y * 5 + x * 4 + c) + 0.05 * Math.sin(x * 9 + z * 8 + a);
    out.set(x * r * lump, y * r * flat * lump, z * r * lump);
  }, r > 0.3 ? 12 : 6, r > 0.3 ? 16 : 8);
}

/** Five arms that lie on what is below. */
function star(r: number): BufferGeometry {
  return skin((u, v, out) => {
    const angle = v * Math.PI * 2;
    const arm = Math.abs(((v * 5) % 1) - 0.5) * 2;
    const reach = r * (0.3 + 0.7 * arm ** 1.7) * u;
    out.set(Math.cos(angle) * reach, r * 0.24 * (1 - u) ** 0.7 * (0.55 + 0.45 * arm) + 0.005, -Math.sin(angle) * reach);
  }, 5, 50);
}

const ANEMONES = ['#e8dcc6', '#d98a4e', '#c9ced0'];
/** Sea anemones: a stalk with a soft crown. */
function anemone(solid: Solid, at: Point, tall: number, colour: string): void {
  solid.add(turned([[0, tall * 0.34], [tall * 0.1, tall * 0.24], [tall * 0.7, tall * 0.2], [tall * 0.8, tall * 0.3], [tall * 0.84, 0]], 12).translate(...at), finish.painted(colour, 0.12));
  for (let i = 0; i < 13; i += 1) {
    const turn = i * 2.4;
    const [out, up] = [tall * (0.2 + 0.018 * i), tall * (1.2 - 0.012 * i)];
    solid.add(rod([at[0] + Math.cos(turn) * out * 0.7, at[1] + tall * 0.8, at[2] + Math.sin(turn) * out * 0.7], [at[0] + Math.cos(turn) * out * 1.5, at[1] + up, at[2] + Math.sin(turn) * out * 1.5], tall * 0.03, 3), finish.painted(colour, 0));
  }
}

/** Stones with what grows and lives on them. */
export function reef(): BufferGeometry {
  const { next } = createRng('reef');
  const solid = new Solid();
  const greys: Finish[] = ['#6f6a62', '#5b5650', '#7d7263', '#66605c'].map((colour) => finish.painted(colour, 0.75));
  const lay = (x: number, z: number, r: number, finish_ = greys[Math.floor(next() * 4)]!) => solid.add(stone(r, next).rotateY(next() * 6).translate(x, ground(x, z) + r * 0.22, z), finish_);
  // Large ones at the sides, where no fish is.
  for (const side of [-1, 1]) {
    for (const [x, z, r] of [[4.6, -1.1, 0.75], [5.7, -0.6, 0.6], [3.9, -2.6, 0.62], [5.3, -2.9, 1.05], [6.8, -1.9, 1.2], [4.4, -4.6, 0.9], [7.6, -4.2, 1.5]] as const) {
      const at = x + next() * 0.5;
      lay(side * at, z, r);
      for (let i = 0; i < 2; i += 1) {
        const [ax, az] = [side * at + (next() - 0.5) * r, z + r * (0.1 + next() * 0.5)];
        if (r > 0.7) anemone(solid, [ax, ground(ax, az) + r * (0.62 + next() * 0.12), az], 0.13 + next() * 0.1, ANEMONES[Math.floor(next() * 3)]!);
      }
    }
  }
  for (let i = 0; i < 34; i += 1) lay((next() - 0.5) * 11, FRONT - 0.5 - next() * 6.5, 0.05 + next() ** 3 * 0.3);
  for (let i = 0; i < 60; i += 1) {
    // Shells and shingle.
    const [x, z] = [(next() - 0.5) * 10, FRONT - 0.15 - next() * 4];
    solid.add(turned([[0, 0.055], [0.018, 0.04], [0.026, 0]], 7).scale(1, 1, 0.8).translate(x, ground(x, z), z), finish.painted(i % 3 ? '#cfc3ab' : '#8c5f52', 0.2));
  }
  const stars: readonly [number, number, number, string][] = [[-2.75, -0.35, 0.2, '#c2571f'], [0.35, -0.05, 0.16, '#b5452c'], [3.2, -0.7, 0.22, '#c9752b'], [-0.9, -1.7, 0.17, '#8d3a4b'], [5.1, 0.05, 0.19, '#b5452c'], [-4.4, 0.05, 0.2, '#c9752b']];
  for (const [x, z, r, colour] of stars) solid.add(star(r).rotateY(next() * 6).translate(x, ground(x, z), z), finish.painted(colour, 0.15));
  return swaying(solid.build());
}

/** Sugar kelp at the sides, and eelgrass in tufts. */
export function weed(): BufferGeometry {
  const { next } = createRng('weed');
  const pieces: BufferGeometry[] = [];
  const golds = ['#7a6420', '#8a6a1c', '#5f5a22', '#93591e'];
  const grow = (x: number, z: number, tall: number, wide: number, colour: string, ruffle: number) => {
    const [turn, lean, phase] = [next() * 3, (next() - 0.5) * 0.7, next() * 6];
    const y = ground(x, z) - 0.03;
    const stalk = ruffle > 0 ? 0.16 : 0;
    const blade = skin((u, v, out) => {
      const across = v - 0.5;
      const shape = u < stalk ? 0.12 : 0.12 + 0.88 * Math.sin(Math.PI * Math.min(1, ((u - stalk) / (1 - stalk)) * 0.93 + 0.06)) ** 0.55;
      const out_ = across * wide * shape;
      const wave = ruffle * Math.abs(across) * 2 * Math.sin(u * 24 + phase + (across > 0 ? 1.5 : 0)) * (shape > 0.3 ? 1 : 0);
      const bend = Math.sin(u * 3.4 + phase) * 0.07 * tall + lean * u * u;
      out.set(x + bend + Math.cos(turn) * out_ + Math.sin(turn) * wave, y + tall * u * (1 - 0.12 * u), z + Math.sin(turn) * out_ + Math.cos(turn) * wave);
    }, ruffle > 0 ? 26 : 10, ruffle > 0 ? 4 : 1);
    pieces.push(swaying(new Solid().add(blade, finish.painted(colour, 0.2)).build(), (at) => 0.2 * (Math.max(0, at - y) / 1.6) ** 1.6));
  };
  for (let i = 0; i < 46; i += 1) {
    const x = (i % 2 ? 1 : -1) * (3.75 + next() ** 0.8 * 5);
    grow(x, FRONT - 0.9 - next() * 5, 1.1 + next() * 1.9, 0.2 + next() * 0.16, golds[i % 4]!, 0.045);
  }
  for (const [tx, tz] of [[-3.1, -2.4], [2.7, -3.1], [0.4, -4], [-1.6, -4.6], [3.4, -0.2], [-3.5, 0.1]] as const) {
    for (let i = 0; i < 16; i += 1) grow(tx + (next() - 0.5) * 0.7, tz + (next() - 0.5) * 0.5, 0.35 + next() * 0.55, 0.035, i % 3 ? '#5d8a35' : '#7d9a3a', 0);
  }
  return mergeGeometries(pieces);
}

/** What somebody has lost here. Another place, another thing. */
const FINDS: readonly ((solid: Solid) => void)[] = [
  // An old anchor with some of its chain.
  (solid) => {
    const iron = finish.painted('#5a3a28', 1);
    solid.add(rod([0, 0.1, 0], [0.55, 1.25, 0], 0.06, 10), iron).add(rod([0.34, 1.12, -0.42], [0.66, 1, 0.42], 0.045, 8), iron);
    solid.add(cable([[-0.62, 0.62, 0.1], [-0.42, 0.16, 0.05], [0.02, 0.02, 0], [0.4, 0, -0.05], [0.72, 0.28, -0.1]], 0.065, 26, 8), iron);
    for (const [x, y, z] of [[-0.62, 0.62, 0.1], [0.72, 0.28, -0.1]] as const) solid.add(box(0.2, 0.05, 0.22, 0.02).rotateZ(x < 0 ? 0.9 : -0.6).translate(x, y, z), iron);
    for (let i = 0; i < 15; i += 1) solid.add(turned([[-0.014, 0.05], [0.014, 0.05], [0.014, 0.075], [-0.014, 0.075], [-0.014, 0.05]], 10).scale(1.5, 1, 1).rotateX(i % 2 ? 0.2 : 1.45).translate(0.62 + i * 0.13, i < 4 ? 1.24 - i * 0.36 : 0.06, Math.sin(i * 0.7) * 0.14), iron);
  },
  // A pot for lobsters, with its line.
  (solid) => {
    const [half, r] = [0.62, 0.4];
    for (const x of [-half, 0, half]) solid.add(pipe([[x, 0.04, -r], [x, 0.34, -r], [x, 0.34 + r * 0.75, 0], [x, 0.34, r], [x, 0.04, r], [x, 0.04, -r]], 0.022, 0.2, 6), finish.timber);
    for (const [y, z] of [[0.05, -r], [0.05, r], [0.05, 0], [0.36, -r], [0.36, r], [0.6, 0], [0.5, -0.24], [0.5, 0.24]] as const) solid.add(rod([-half - 0.05, y, z], [half + 0.05, y, z], 0.018, 6), finish.timber);
    const net = finish.painted('#3d7a5c', 0.2);
    for (let i = 0; i <= 11; i += 1) for (const z of [-1, 1]) solid.add(rod([-half + i * 0.11, 0.08, z * r], [-half + ((i + 2) % 12) * 0.11, 0.36, z * r], 0.006, 4), net);
    for (let i = 0; i <= 10; i += 1) for (const z of [-1, 1]) solid.add(rod([-half + i * 0.12, 0.36, z * r], [-half + i * 0.12 + 0.03, 0.6, 0], 0.006, 4), net);
    solid.add(cable([[half, 0.4, 0], [half + 0.35, 0.2, 0.2], [half + 0.8, 0.05, 0.05], [half + 1.2, 0.03, 0.25]], 0.016, 30, 5), finish.painted('#d9551c', 0.2));
  },
  // The ribs of a rowing boat.
  (solid) => {
    const old = finish.painted('#4c3c2c', 0.9);
    solid.add(beam([-1.5, 0.04, 0], [1.4, 0.1, -0.15], 0.12), old);
    for (let i = 0; i < 7; i += 1) {
      const [x, wide] = [-1.2 + i * 0.4, 0.62 * Math.sin(((i + 1.3) / 8.4) * Math.PI)];
      for (const side of [-1, 1]) if ((i * 3 + side) % 5) solid.add(cable([[x, 0.08, 0], [x, 0.14, side * wide * 0.6], [x, 0.42, side * wide], [x + 0.03, 0.55 + (i % 3) * 0.13, side * wide * 1.08]], 0.035, 12, 6), old);
    }
    solid.add(beam([-1.1, 0.5, -0.52], [0.9, 0.56, -0.6], 0.03, 0.16), old).add(cable([[1.3, 0.1, -0.15], [1.62, 0.36, -0.18], [1.72, 0.85, -0.2]], 0.05, 12, 6), old);
  },
  // A bicycle, as in every harbour.
  (solid) => {
    const [rust, red] = [finish.painted('#6b4027', 1), finish.painted('#8f2f22', 0.95)];
    for (const x of [-0.62, 0.62]) {
      solid.add(turned([[-0.02, 0.36], [0.02, 0.36], [0.02, 0.4], [-0.02, 0.4], [-0.02, 0.36]], 30).rotateX(Math.PI / 2).translate(x, 0.4, 0), rust);
      for (let i = 0; i < 12; i += 1) solid.add(rod([x, 0.4, 0], [x + Math.cos((i / 6) * Math.PI) * 0.37, 0.4 + Math.sin((i / 6) * Math.PI) * 0.37, 0], 0.005, 4), rust);
    }
    for (const [a, b] of [[[-0.62, 0.4, 0], [-0.08, 0.36, 0]], [[-0.62, 0.4, 0], [-0.22, 0.92, 0]], [[-0.08, 0.36, 0], [-0.25, 1.02, 0]], [[-0.22, 0.9, 0], [0.4, 0.94, 0]], [[-0.08, 0.36, 0], [0.42, 0.84, 0]], [[0.62, 0.4, 0], [0.38, 1.08, 0]]] as const) solid.add(rod([...a], [...b], 0.024, 8), red);
    solid.add(cable([[0.3, 1.1, -0.28], [0.44, 1.14, -0.1], [0.44, 1.14, 0.1], [0.3, 1.1, 0.28]], 0.016, 14, 6), rust).add(box(0.28, 0.06, 0.15, 0.03).translate(-0.27, 1.05, 0), finish.rubber);
  },
];
/** Where each lies, on the sand behind the fish. */
const LIES: readonly { at: readonly [number, number]; turn: number; lean: number }[] = [
  { at: [-1.1, -2.7], turn: 0.3, lean: 0 }, { at: [0.6, -2.3], turn: -0.35, lean: 0.06 }, { at: [0.3, -3], turn: 0.18, lean: 0 }, { at: [-0.4, -2.5], turn: 0.25, lean: -0.5 },
];

export function find(trip: number): BufferGeometry {
  const nr = trip % FINDS.length;
  const { at: [x, z], turn, lean } = LIES[nr]!;
  const solid = new Solid();
  FINDS[nr]!(solid);
  return swaying(solid.build().rotateX(lean).rotateY(turn).translate(x, ground(x, z) - 0.05, z));
}

/** A line from the beam, one metre long and hanging down. */
export const lineShape = (): BufferGeometry => bar(0.014, 1, 0.014).translate(0, -0.5, 0);
