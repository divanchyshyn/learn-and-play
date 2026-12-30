import { BufferAttribute } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../maths';
import { finish, QUAYS, Solid } from '../three';
import type { Finish, Point } from '../three';
import { bar, box, cable, propeller, rod, skin, turned } from '../three/shapes';
import { bedAt } from './bed';

/** What stands and lies on the bed of the fjord. y = 0 is the bed. */

const weed: Finish = { colour: '#4d5a2a', roughness: 0.7, metalness: 0, wear: 0.4 };
const stone: Finish = { colour: '#6d675c', roughness: 0.95, metalness: 0, wear: 0.8 };

/** Tells how much each corner sways, by its height. Kelp does, and nothing else. */
function swaying(geometry: BufferGeometry, by: (y: number) => number = () => 0): BufferGeometry {
  const at = geometry.getAttribute('position');
  geometry.setAttribute('sway', new BufferAttribute(Float32Array.from({ length: at.count }, (_, i) => by(at.getY(i))), 1));
  return geometry;
}

/** A group of tangle: stalks that stand up, each with a hand of long blades. */
export function kelp(): BufferGeometry {
  const { next } = createRng('kelp bed');
  const solid = new Solid();
  const greens: Finish[] = ['#6d5a24', '#5b5a26', '#7c6a2e'].map((colour) => ({ ...weed, colour }));
  for (let i = 0; i < 5; i += 1) {
    const angle = i * 2.4;
    const [x, z, tall] = [Math.cos(angle) * 0.5 * i ** 0.5, Math.sin(angle) * 0.5 * i ** 0.5, 1.5 + next() * 1.9];
    const lean = [(next() - 0.5) * 0.7, (next() - 0.5) * 0.7] as const;
    const top: Point = [x + lean[0], tall, z + lean[1]];
    solid.add(cable([[x, -0.2, z], [x + lean[0] * 0.3, tall * 0.5, z + lean[1] * 0.3], top], 0.035, 3, 3), greens[i % 3]!);
    for (let blade = 0; blade < 6; blade += 1) {
      const way = blade * 1.05 + next();
      const [long, wide, droop] = [1.1 + next() * 1.2, 0.09 + next() * 0.07, 0.2 + next() * 0.9];
      solid.add(skin((u, v, out) => {
        const w = wide * Math.sin(Math.min(1, u * 1.25 + 0.12) * Math.PI) ** 0.7 * (v - 0.5) * 2;
        const far = long * u * 0.75;
        out.set(top[0] + Math.cos(way) * far - Math.sin(way) * w, top[1] + long * u * 0.95 - droop * u * u + Math.abs(v - 0.5) * 0.06, top[2] + Math.sin(way) * far + Math.cos(way) * w);
      }, 4, 2), greens[(i + blade) % 3]!);
    }
  }
  return swaying(solid.build(), (y) => 0.055 * Math.max(0, y) ** 1.5);
}

/** A boulder with weed on its top, and anemones and sea stars on its sides. About a metre across. */
export function boulder(): BufferGeometry {
  const { next } = createRng('boulder');
  const solid = new Solid();
  const lump = (x: number, y: number, z: number): number => 1 + 0.16 * Math.sin(x * 2.9 + 1) * Math.cos(z * 2.5) + 0.1 * Math.sin(y * 5 + x * 4) + 0.05 * Math.sin(x * 9 + z * 8);
  const at = (polar: number, angle: number): Point => {
    const [x, y, z] = [Math.sin(polar) * Math.cos(angle), Math.cos(polar), -Math.sin(polar) * Math.sin(angle)];
    const far = 0.55 * lump(x, y, z);
    return [x * far, y * far * 0.75 + 0.18, z * far];
  };
  solid.add(skin((u, v, out) => void out.set(...at(Math.PI * (1 - v), u * Math.PI * 2)), 12, 7), stone);
  for (let i = 0; i < 12; i += 1) {
    const [x, y, z] = at(next() * 0.8, next() * 6.3);
    solid.add(rod([x, y - 0.05, z], [x + (next() - 0.5) * 0.12, y + 0.1 + next() * 0.12, z + (next() - 0.5) * 0.12], 0.012, 3), weed);
  }
  for (const [i, colour] of ['#e6d9c2', '#d5803f'].entries()) {
    const [x, y, z] = at(1.05 + next() * 0.25, i * 2.4 + next());
    const out = Math.hypot(x, z);
    for (let arm = 0; arm < 5; arm += 1) {
      const turn = arm * 1.257;
      solid.add(rod([x, y, z], [x * (1 + 0.1 / out) + Math.cos(turn) * 0.05, y + Math.sin(turn) * 0.05 + 0.04, z * (1 + 0.1 / out)], 0.016, 3), finish.painted(colour, 0));
    }
  }
  for (const [angle, polar] of [[3.9, 0.9]] as const) {
    const [x, y, z] = at(polar, angle);
    for (let arm = 0; arm < 5; arm += 1) solid.add(rod([x, y + 0.015, z], [x + Math.cos(arm * 1.257) * 0.13, y + 0.01 - Math.abs(Math.cos(arm * 1.257)) * 0.05, z + Math.sin(arm * 1.257) * 0.13], 0.024, 3), finish.painted('#b8452a', 0.2));
  }
  return swaying(solid.build());
}

/** The walls and piles under the quays, down to the bed. In the places of the harbour. */
export function underQuays(): BufferGeometry {
  const solid = new Solid();
  const dark: Finish = { colour: '#4b4a42', roughness: 0.95, metalness: 0, wear: 0.9 };
  const pile: Finish = { colour: '#5a4d3a', roughness: 0.9, metalness: 0, wear: 0.9 };
  for (const { x: [x0, x1], z: [z0, z1] } of QUAYS) {
    solid.add(bar(x1 - x0 - 0.1, 12, z1 - z0 - 0.1).translate((x0 + x1) / 2, -6.4, (z0 + z1) / 2), dark);
    for (let x = x0 + 1; x < x1; x += 4) solid.add(rod([x, bedAt(x, z0) - 1, z0 - 0.25], [x, 0.4, z0 - 0.25], 0.22, 7), pile);
    for (let z = z0 + 1; z < Math.min(z1, 40); z += 4) solid.add(rod([x0 - 0.25, bedAt(x0, z) - 1, z], [x0 - 0.25, 0.4, z], 0.22, 7), pile);
  }
  return solid.build();
}

/** An old plane that came down on the fjord long ago: one wing broken off, its nose in the sand. */
export function sunkenPlane(): BufferGeometry {
  const { next } = createRng('sunken plane');
  const solid = new Solid();
  const skinned: Finish = { colour: '#6f7f78', roughness: 0.75, metalness: 0.15, wear: 0.95 };
  const belly: Finish = { ...skinned, colour: '#8f9a92' };
  const hole = finish.painted('#0c1416', 0);
  const tube = (x: number): number => 0.95 * Math.sin(Math.min(1, (x + 7.4) / 5.6) * Math.PI * 0.5) ** 0.7 * (x > 2.6 ? 1 - 0.14 * (x - 2.6) ** 2 : 1) + 0.1;
  const middle = (x: number): number => 1.25 + 0.05 * Math.max(0, -x);
  const hull = (from: number, to: number, paint: Finish) => solid.add(skin((u, v, out) => {
    const x = 4 - 11.4 * u;
    const angle = (from + (to - from) * v) * Math.PI * 2;
    out.set(x, middle(x) + Math.cos(angle) * tube(x) * 1.12, Math.sin(angle) * tube(x));
  }, 20, 12), paint);
  hull(-0.3, 0.3, skinned);
  hull(0.3, 0.7, belly);
  // The cockpit has lost its glass, and only the frames stand.
  solid.add(box(2.1, 0.1, 1.15, 0.04).translate(0.9, 2.28, 0), hole);
  for (const x of [-0.1, 0.65, 1.4, 1.95]) solid.add(cable([[x, 2.2, 0.58], [x - 0.05, 2.75, 0.38], [x - 0.05, 2.9, 0], [x - 0.05, 2.75, -0.38], [x, 2.2, -0.58]], 0.035, 12, 5), finish.darkSteel);
  const wing = (side: number, long: number): BufferGeometry => skin((u, v, out) => {
    const chord = 2.5 - 1.1 * u;
    // Round the wing: over it, and back under it.
    const over = v < 0.5;
    const along_ = over ? 1 - v * 2 : v * 2 - 1;
    const thick = 0.17 * (1 - 0.55 * u) * Math.sin(Math.min(1, along_ * 1.25) * Math.PI) ** 0.6;
    // Torn where it ends.
    const end = u > 0.98 ? (next() - 0.5) * 0.5 : 0;
    out.set(1.8 - 0.3 * u - chord * along_, (over ? thick : -thick * 0.5) + 0.1 * u * long * 0.12, side * (0.6 + (long + end) * u));
  }, 10, 16);
  solid.add(wing(1, 5.6).translate(0, 0.75, 0), skinned);
  solid.add(wing(-1, 2.1).translate(0, 0.75, 0), skinned);
  // The broken half lies beside it.
  solid.add(wing(-1, 3.6).rotateX(-0.16).rotateY(0.7).translate(-2.5, -0.05, -3.4), skinned);
  for (const side of [1, -1]) solid.add(skin((u, v, out) => void out.set(-5.6 - 1.2 * v - 0.5 * u * (1 - v), 1.75 + 0.02 * u, side * (0.1 + 2 * u)), 4, 4), skinned).add(skin((u, v, out) => void out.set(-5.6 - 1.2 * (1 - v) - 0.5 * u * v, 1.72, side * (0.1 + 2 * u)), 4, 4), belly);
  solid.add(box(1.25, 1.9, 0.1, 0.04).rotateZ(0.25).translate(-6.4, 2.6, 0), skinned);
  // The engine, with one blade bent and one gone.
  solid.add(turned([[0, 0.8], [0.9, 0.95], [1.1, 0.9], [1.1, 0]], 18).rotateZ(-Math.PI / 2).translate(3.2, 1.2, 0), finish.darkSteel);
  for (let i = 0; i < 9; i += 1) solid.add(rod([4.15, 1.2 + Math.cos(i * 0.698) * 0.2, Math.sin(i * 0.698) * 0.2], [4.15, 1.2 + Math.cos(i * 0.698) * 0.8, Math.sin(i * 0.698) * 0.8], 0.11, 6), finish.darkSteel);
  solid.add(propeller(2, 1.55, 0.16, 0.6).rotateX(0.6).translate(4.6, 1.2, 0), finish.bronze);
  // What has grown on it.
  for (let i = 0; i < 46; i += 1) {
    const x = 3 - next() * 9;
    const side = (next() - 0.5) * 1.1;
    const y = middle(x) + tube(x) * 1.1 * Math.cos(side);
    solid.add(rod([x, y - 0.05, Math.sin(side) * tube(x)], [x + (next() - 0.5) * 0.3, y + 0.15 + next() * 0.4, Math.sin(side) * tube(x) + (next() - 0.5) * 0.3], 0.02, 3), weed);
  }
  return swaying(solid.build());
}

/** Where the lid of the chest is hinged, and how high the gold lies. */
const CHEST = { long: 1.9, wide: 1.15, high: 0.95 } as const;
/** An old chest full of coins, half down in the sand, beside the anchor of the ship that lost it. */
export function chest(): BufferGeometry {
  const { next } = createRng('chest');
  const solid = new Solid();
  const { long, wide, high } = CHEST;
  const wood: Finish = { colour: '#5e3f25', roughness: 0.85, metalness: 0, wear: 0.7 };
  const iron: Finish = { colour: '#4a4038', roughness: 0.7, metalness: 0.5, wear: 0.9 };
  const gold: Finish = { colour: '#e0a63a', roughness: 0.25, metalness: 1, wear: 0 };
  for (const side of [1, -1]) {
    solid.add(bar(long, high, 0.09).translate(0, high / 2, (side * wide) / 2), wood).add(bar(0.09, high, wide).translate((side * long) / 2, high / 2, 0), wood);
    for (const x of [-0.7, 0, 0.7]) solid.add(bar(0.13, high + 0.03, 0.03).translate(x, high / 2, side * (wide / 2 + 0.05)), iron);
    for (const z of [-0.5, 0.5]) solid.add(bar(0.03, high + 0.03, 0.13).translate(side * (long / 2 + 0.05), high / 2, z), iron);
  }
  solid.add(bar(long, 0.08, wide).translate(0, 0.06, 0), wood);
  // The lid is a half barrel, and stands open.
  const lid = (radius: number, from: number, to: number) => skin((u, v, out) => {
    const angle = v * Math.PI;
    out.set(from + (to - from) * u, Math.sin(angle) * radius, wide / 2 - Math.cos(angle) * radius);
  }, 1, 12);
  const open = (piece: BufferGeometry): BufferGeometry => piece.rotateX(-1.85).translate(0, high + 0.02, -wide / 2);
  solid.add(open(lid(wide / 2, -long / 2, long / 2)), wood);
  for (const x of [-0.75, 0, 0.75]) solid.add(open(lid(wide / 2 + 0.03, x - 0.07, x + 0.07)), iron);
  // Gold in a heap, over the edge and in the sand.
  solid.add(skin((u, v, out) => {
    const [x, z] = [(u - 0.5) * (long - 0.1), (0.5 - v) * (wide - 0.1)];
    out.set(x, high * 0.78 + 0.26 * Math.exp(-((x / 0.7) ** 2) - (z / 0.45) ** 2) + 0.03 * Math.sin(x * 23) * Math.sin(z * 27), z);
  }, 16, 10), gold);
  for (let i = 0; i < 90; i += 1) {
    const spilt = i > 44;
    const [x, z] = spilt ? [(next() - 0.5) * 2.4, wide / 2 + 0.1 + next() ** 2 * 1.4] : [(next() - 0.5) * (long - 0.2), (next() - 0.5) * (wide - 0.2)];
    const y = spilt ? 0.1 + 0.05 * next() : high * 0.8 + 0.26 * Math.exp(-((x / 0.7) ** 2) - (z / 0.45) ** 2);
    solid.add(turned([[-0.012, 0], [-0.012, 0.07], [0.012, 0.07], [0.012, 0]], 9).rotateX((next() - 0.5) * 1.2).rotateZ((next() - 0.5) * 1.2).translate(x, y, z), gold);
  }
  const whole = new Solid();
  // The anchor: a shank with a ring and a stock, and two arms.
  const anchor: Finish = { ...iron, wear: 1 };
  whole.add(rod([0, 0, 0], [0, 3.1, 0], 0.11, 8), anchor).add(rod([0, 2.75, -1.05], [0, 2.75, 1.05], 0.085, 8), anchor);
  whole.add(cable([[-1.15, 0.85, 0], [-0.8, 0.2, 0], [0, -0.05, 0], [0.8, 0.2, 0], [1.15, 0.85, 0]], 0.12, 18, 8), anchor);
  for (const side of [1, -1]) whole.add(box(0.42, 0.5, 0.46, 0.05).rotateZ(side * -0.6).translate(side * 1.08, 0.72, 0), anchor);
  whole.add(cable([[0, 3.05, 0], [0.22, 3.25, 0], [0, 3.5, 0], [-0.22, 3.25, 0], [0, 3.05, 0]], 0.045, 16, 6), anchor);
  const lying = whole.build().rotateZ(0.95).rotateY(0.6).translate(2.6, 0.25, -1.3);
  const all = solid.build().rotateX(0.1).rotateZ(-0.12).translate(0, -0.16, 0);
  return swaying(mergeGeometries([all, lying]));
}
