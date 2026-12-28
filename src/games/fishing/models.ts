import type { BufferGeometry } from 'three';
import { BufferAttribute, Color, PlaneGeometry } from 'three';
import { createRng } from '../../maths';
import { finish, Solid } from '../../three';
import type { Point } from '../../three';
import { bar, beam, box, cable, panel, rod, skin, turned } from '../../three/shapes';

/** Seen from the side: x along the boat with the bow at +x, z towards the player, and the surface at y = 0. */

/** The front of the water, as if the lens were half under. */
export const FRONT = 0.45;
export const FLOOR = -4.75;
/** The beam the catch hangs from, outside the side of the boat. */
export const BEAM = { y: 2.75, z: -0.1, half: 1.8, x: -0.95 } as const;
export const DISPLAY: Point = [BEAM.x, 3.42, BEAM.z + 0.12];
export const BOARD: Point = [1.9, 2.95, -0.62];
const MIDDLE = -1.6;

const steel = finish.steel;
const dark = finish.darkSteel;
const white = finish.painted('#dfdfd6', 0.4);
const blue = finish.painted('#1d4a66', 0.45);
const red = finish.painted('#8a2a1c', 0.6);

/** A small coastal fishing boat, with a wheelhouse forward and a weighing beam along the side. */
export function boat(): BufferGeometry {
  const solid = new Solid();
  const LONG = 6.2;
  const half = (u: number): number => 1.02 * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.45) / 0.55) ** 2.6)) * (0.86 + 0.14 * Math.min(1, u / 0.3));
  const rim = (u: number): number => 0.72 + 0.62 * Math.max(0, (u - 0.35) / 0.65) ** 2;
  const keel = (u: number): number => -0.72 + 0.62 * Math.max(0, (u - 0.72) / 0.28) ** 2 + 0.12 * Math.max(0, 0.2 - u) * 5;
  // The side between two shares of its height, drawn inside and out.
  const plate = (from: number, to: number, side: number, inside: boolean) => skin((u, v, out) => {
    const w = inside ? v : 1 - v;
    const h = from + (to - from) * (side > 0 ? w : 1 - w);
    const y = keel(u) + (rim(u) - keel(u)) * h;
    out.set(-LONG / 2 + u * LONG + 0.35 * h * u ** 3, y, MIDDLE + side * half(u) * h ** 0.42);
  }, 40, 8);
  for (const side of [-1, 1]) for (const inside of [false, true]) {
    solid.add(plate(0, 0.55, side, inside), red).add(plate(0.55, 0.86, side, inside), blue).add(plate(0.86, 1, side, inside), white);
  }
  solid.add(panel([[-3.08, -0.5, MIDDLE - 0.72], [-3.08, 0.72, MIDDLE - 0.88], [-3.08, 0.72, MIDDLE + 0.88], [-3.08, -0.5, MIDDLE + 0.72]], 0.05), blue);
  solid.add(box(5, 0.06, 1.7, 0.01).translate(-0.5, 0.28, MIDDLE), finish.timber);
  for (const side of [-1, 1]) {
    solid.add(cable(Array.from({ length: 14 }, (_, i): Point => {
      const u = i / 13;
      return [-LONG / 2 + u * LONG + 0.35 * u ** 3, rim(u) + 0.02, MIDDLE + side * half(u)];
    }), 0.055, 40, 8), dark);
  }
  // The wheelhouse, with windows all round.
  solid.add(box(1.5, 1.75, 1.4, 0.06).translate(1.35, 1.15, MIDDLE), white).add(box(1.75, 0.08, 1.65, 0.03).translate(1.35, 2.06, MIDDLE), blue);
  for (const x of [1, 1.7]) solid.add(box(0.52, 0.5, 1.44, 0.03).translate(x, 1.58, MIDDLE), finish.glass);
  solid.add(box(1.54, 0.5, 1.1, 0.03).translate(1.35, 1.58, MIDDLE), finish.glass);
  solid.add(rod([1.35, 2.05, MIDDLE - 0.3], [1.35, 3.7, MIDDLE - 0.3], 0.035), white).add(rod([1.35, 3.3, MIDDLE - 0.3], [2.95, 1.4, MIDDLE], 0.012, 5), dark);
  solid.add(turned([[0, 0], [0.02, 0.2], [0.14, 0.2], [0.18, 0.12], [0.18, 0]], 18).translate(1.35, 3.7, MIDDLE - 0.3), white);
  // Two frames carry the sign over the wheelhouse, out to the side of it.
  for (const x of [1.35, 2.1]) solid.add(rod([x, 2.08, MIDDLE + 0.6], [x, 2.75, BOARD[2] - 0.06], 0.03), dark);
  solid.add(box(2.2, 0.68, 0.05, 0.01).translate(BOARD[0], BOARD[1], BOARD[2] - 0.05), dark);
  // Tubs and a net hauler on the deck.
  for (const [x, z] of [[-2.4, -0.3], [-1.5, -0.35], [-2.4, 0.4]] as const) solid.add(box(0.8, 0.42, 0.55, 0.04).translate(x, 0.52, MIDDLE + z), finish.painted('#b4551f', 0.45));
  solid.add(rod([-0.4, 0.75, MIDDLE - 0.35], [-0.4, 0.75, MIDDLE + 0.35], 0.3, 20), finish.rope).add(box(0.12, 0.8, 0.9, 0.02).translate(-0.4, 0.6, MIDDLE), dark);
  // Two davits reach out over the side, and carry the weighing beam.
  for (const x of [BEAM.x - 1.2, BEAM.x + 1.2]) {
    solid.add(rod([x, 0.3, MIDDLE + 0.72], [x, 3.75, MIDDLE + 0.72], 0.05, 10), white);
    solid.add(beam([x, 3.75, MIDDLE + 0.68], [x, 3.75, BEAM.z + 0.06], 0.08), white).add(rod([x, 3.2, MIDDLE + 0.72], [x, 3.72, BEAM.z - 0.4], 0.03), white);
  }
  solid.add(beam([BEAM.x - 1.35, 3.75, BEAM.z], [BEAM.x + 1.35, 3.75, BEAM.z], 0.1), white);
  // The scale hangs in the middle, and the beam hangs from it in two chains.
  solid.add(box(1.9, 0.62, 0.16, 0.04).translate(DISPLAY[0], DISPLAY[1], BEAM.z), finish.painted('#20262a', 0.2));
  for (const side of [-1, 1]) solid.add(rod([BEAM.x + side * 0.5, 3.12, BEAM.z], [BEAM.x + side * 1.2, BEAM.y, BEAM.z], 0.018, 6), steel);
  solid.add(rod([BEAM.x - BEAM.half, BEAM.y, BEAM.z], [BEAM.x + BEAM.half, BEAM.y, BEAM.z], 0.045, 10), steel);
  for (let i = -4; i <= 4; i += 1) solid.add(turned([[-0.06, 0.06], [0.06, 0.06]], 10).rotateZ(Math.PI / 2).translate(BEAM.x + i * 0.42, BEAM.y, BEAM.z), dark);
  return solid.build();
}

/** Sand with stones and weed, cut off at the front. */
export function floor(): BufferGeometry {
  const solid = new Solid();
  const sand = finish.painted('#a08e6c', 0.35);
  const height = (x: number, z: number): number => FLOOR + 0.13 * Math.sin(x * 1.3 + z) * Math.sin(z * 0.9 + 1) + 0.05 * Math.max(0, -z - 3);
  const [wide, deep] = [44, 11];
  solid.add(skin((u, v, out) => {
    const [x, z] = [(u - 0.5) * wide, FRONT - v * deep];
    out.set(x, height(x, z), z);
  }, 110, 24), sand);
  solid.add(skin((u, v, out) => {
    const x = (u - 0.5) * wide;
    out.set(x, -9 + v * (height(x, FRONT) + 9), FRONT);
  }, 110, 1), finish.painted('#5d5140', 0.8));
  const { next } = createRng('floor');
  for (let i = 0; i < 46; i += 1) {
    const [x, z, r] = [(next() - 0.5) * 24, FRONT - 0.7 - next() * 7, 0.12 + next() ** 3 * 0.75];
    solid.add(turned([[-r * 0.5, r * 0.8], [r * 0.1, r], [r * 0.45, r * 0.7], [r * 0.6, r * 0.25], [r * 0.6, 0]], 7 + (i % 3)).rotateY(next() * 6).rotateZ((next() - 0.5) * 0.6).translate(x, height(x, z), z), finish.painted(['#6b6a62', '#57564f', '#77705f'][i % 3]!, 0.9));
  }
  // Kelp, at the sides where it does not hide a fish.
  for (let i = 0; i < 40; i += 1) {
    const x = (i % 2 ? 1 : -1) * (3.9 + next() * 5);
    const z = FRONT - 1 - next() * 4;
    const [tall, lean, turn] = [0.8 + next() * 1.5, (next() - 0.5) * 0.8, next() * 6];
    const y = height(x, z);
    const leaf = (back: boolean) => skin((u, v, out) => {
      const across = ((back ? 1 - v : v) - 0.5) * 0.16 * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.07)) ** 0.7;
      const bend = Math.sin(u * 5 + i) * 0.08 + lean * u * u;
      out.set(x + bend + Math.cos(turn) * across, y + tall * u, z + Math.sin(turn) * across);
    }, 12, 2);
    const weed = finish.painted(i % 3 ? '#5a5a22' : '#6d5a26', 0.3);
    solid.add(leaf(false), weed).add(leaf(true), weed);
  }
  return solid.build();
}

/** The water far behind, lighter towards the surface. */
export function distance(): BufferGeometry {
  const plane = new PlaneGeometry(90, 12, 1, 12).translate(0, -6, 0);
  const at = plane.getAttribute('position');
  const colours = new Float32Array(at.count * 3);
  const [light, deep] = [new Color('#4f9aa0'), new Color('#0f3f4e')];
  for (let i = 0; i < at.count; i += 1) light.clone().lerp(deep, Math.min(1, -at.getY(i) / 5.5)).toArray(colours, i * 3);
  plane.setAttribute('color', new BufferAttribute(colours, 3));
  return plane;
}

/** A line from the beam, one metre long and hanging down. */
export const lineShape = (): BufferGeometry => bar(0.014, 1, 0.014).translate(0, -0.5, 0);
