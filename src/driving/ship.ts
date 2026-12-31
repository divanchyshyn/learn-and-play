import type { BufferGeometry } from 'three';
import { createRng } from '../maths';
import { finish, Solid } from '../three';
import type { Finish, Point } from '../three';
import { bar, beam, box, cable, rod, skin, turned } from '../three/shapes';
import { anemone, cannon, coral, swaying, together } from './growth';
import { SHIP } from './ruins';

/** An old sailing ship that broke in two on the bed of the fjord. x is forwards and y = 0 is the bed. */

const wood = (colour: string, wear = 0.75): Finish => ({ colour, roughness: 0.9, metalness: 0, wear });
const PLANKS = ['#6b5236', '#5d4830', '#76603f', '#524330', '#5f5a3c'].map((colour) => wood(colour));
const [FRAME, DECK, SPAR] = [wood('#4b3a27', 0.9), wood('#7d6a4a'), wood('#6a5539')];
const HOLE = finish.painted('#080d0f', 0);
const GILT: Finish = { colour: '#a5823c', roughness: 0.5, metalness: 0.7, wear: 0.6 };
const ROPE: Finish = { ...finish.rope, colour: '#6f6848' };

/** From the middle of the ship to its bow and its stern. */
const HALF = 15;
/** Half its width at the rail, by where along the ship. */
const beamAt = (x: number): number => (x > 0 ? 4.1 * Math.sqrt(Math.max(0, 1 - (x / HALF) ** 2.6)) : 4.1 - 1.2 * (-x / HALF) ** 2);
/** Its lower and its upper edge. */
const keelAt = (x: number): number => (x > 0 ? 3.4 * (x / HALF) ** 5 : 1.7 * (-x / HALF) ** 4);
const railAt = (x: number): number => 5.6 + 1.7 * (x / HALF) ** 2 + (x < -8.6 ? 1.9 : 0) + (x > 9.5 ? 0.8 : 0);
const deckAt = (x: number): number => railAt(x) - 0.95;
/** The side of the hull, from the keel at 0 to the rail at 1. */
function sideAt(x: number, v: number, side: number, out = 0): Point {
  const [low, high] = [keelAt(x), railAt(x)];
  const fine = 0.42 + 0.5 * Math.max(0, Math.abs(x) / HALF - 0.45);
  const half = beamAt(x) * v ** fine * (1 - 0.13 * Math.max(0, v - 0.6) / 0.4);
  return [x, low + (high - low) * v, side * (half + out)];
}

function hull(aft: boolean, next: () => number): Solid {
  const solid = new Solid();
  const [from, to] = aft ? [-HALF, -2.5] : [2.5, HALF - 0.25];
  /** More is gone close to where it broke. */
  const broken = (x: number): number => Math.max(0, 1 - Math.abs(x - (aft ? to : from)) / 4.5);
  const STRAKES = 13;
  for (const side of [-1, 1]) {
    for (let row = 0; row < STRAKES; row += 1) {
      for (let at = from - (row % 3) * 1.1; at < to; at += 3.3) {
        const [a, b] = [Math.max(from, at), Math.min(to, at + 3.3)];
        if (b - a < 0.3 || next() < 0.07 + broken((a + b) / 2) * 0.55 + (row > 8 ? 0.05 : 0)) continue;
        const loose = next() < 0.1 ? 0.25 : 0;
        solid.add(skin((u, v, out) => {
          const x = a + 0.02 + (b - a - 0.04) * u;
          out.set(...sideAt(x, (row + 0.03 + v * 0.95) / STRAKES, side, 0.14 + loose * u + 0.05 * (1 - v)));
        }, 4, 1), PLANKS[Math.floor(next() * PLANKS.length)]!);
      }
    }
    // Two heavy bands along the side, and the rail.
    for (const v of [0.7, 0.86, 1]) solid.add(cable(Array.from({ length: 9 }, (_, i) => sideAt(from + ((to - from) * i) / 8, v, side, 0.2)), v === 1 ? 0.15 : 0.12, 18, 5), FRAME);
  }
  for (let x = from + 0.4; x < to; x += 1.05) {
    const left = 1 - broken(x) * next() * 0.7;
    for (const side of [-1, 1]) solid.add(cable([0, 0.04, 0.14, 0.35, 0.65, 1].map((v) => sideAt(x, v * left, side, 0)), 0.13, 10, 4), FRAME);
    const y = deckAt(x) - 0.2;
    const wide = beamAt(x) * 0.88;
    if (left > 0.7) solid.add(bar(0.24, 0.26, wide * 2).translate(x, y, 0), FRAME);
  }
  // The deck, with holes in it.
  for (let row = -7; row <= 7; row += 1) {
    for (let at = from + ((row + 7) % 3) * 0.7; at < to; at += 2.1) {
      const middle = at + 1.05;
      if (Math.abs(row) * 0.52 + 0.26 > beamAt(middle) * 0.87 || at + 2.1 > to + 0.6 || next() < 0.16 + broken(middle) * 0.6) continue;
      solid.add(beam([at + 0.02, deckAt(at), row * 0.52], [at + 2.08, deckAt(at + 2.1), row * 0.52], 0.1, 0.49), next() < 0.7 ? DECK : PLANKS[0]!);
    }
  }
  solid.add(cable(Array.from({ length: 7 }, (_, i) => { const x = from + ((to - from) * i) / 6; return [x, keelAt(x) - 0.15, 0] as Point; }), 0.24, 18, 5), FRAME);
  // Ports, and the guns that still look out of them.
  for (const x of aft ? [-10.5, -7.6, -4.7] : [4.6, 7.4]) {
    for (const side of [-1, 1]) {
      const [, y, z] = sideAt(x, 0.6, side, 0.2);
      solid.add(bar(0.95, 0.85, 0.12).translate(x, y, z), HOLE);
      for (const edge of [-1, 1]) solid.add(bar(1.15, 0.12, 0.2).translate(x, y + edge * 0.46, z), FRAME).add(bar(0.12, 0.95, 0.2).translate(x + edge * 0.52, y, z), FRAME);
      if (next() < 0.75) solid.join(cannon(false).rotateY((-side * Math.PI) / 2 + (next() - 0.5) * 0.2).translate(x, y - 0.28, z - side * 0.45));
      solid.add(bar(1, 0.08, 0.8).rotateX(-side * 0.5).translate(x, y + 0.72, z + side * 0.35), PLANKS[3]!);
    }
  }
  return solid;
}

/** Rope ladders from the rail to a mast. */
function shrouds(solid: Solid, foot: Point, top: Point, wide: number, next: () => number): void {
  const at = (i: number, f: number): Point => [foot[0] + (i - 1.5) * wide * (1 - f * 0.85) + (top[0] - foot[0]) * f, foot[1] + (top[1] - foot[1]) * f, foot[2] + (top[2] - foot[2]) * f];
  for (let i = 0; i < 4; i += 1) solid.add(rod(at(i, 0), at(i, i === 2 ? 0.45 : 1), 0.045, 4), ROPE);
  for (let f = 0.08; f < 0.9; f += 0.085) if (next() > 0.3) solid.add(rod(at(0, f), at(next() < 0.3 ? 1 : 3, f), 0.028, 3), ROPE);
}

/** What is left of a sail under its yard. It hangs from y = 0. */
function rags(wide: number, long: number, seed: string): BufferGeometry {
  const { next } = createRng(seed);
  const solid = new Solid();
  for (let i = 0; i < 6; i += 1) {
    const [z, cut] = [-wide / 2 + (i * wide) / 6, long * (0.25 + next() * 0.75)];
    if (i === 2) continue;
    solid.add(skin((u, v, out) => {
      const across = z + (wide / 6) * (0.03 + v * 0.95 * (1 - 0.5 * u * (0.4 + (i % 2) * 0.6)));
      out.set(0.35 * Math.sin(u * 2.4) + 0.1 * Math.sin(v * 3 + i), -cut * u * (1 - 0.25 * Math.abs(v - 0.5)), across);
    }, 8, 3), { colour: '#a8a083', roughness: 0.95, metalness: 0, wear: 0.9 });
  }
  return swaying(solid.build(), (y) => 0.16 * Math.max(0, -y) ** 1.2);
}

export function ship(): BufferGeometry {
  const { next } = createRng('ship');
  const placed = (piece: BufferGeometry, { x, z, turn, lean, pitch }: { x: number; z: number; turn: number; lean: number; pitch: number }, middle: number): BufferGeometry =>
    piece.translate(-middle, -0.9, 0).rotateX(lean).rotateZ(pitch).rotateY(turn).translate(x, 0, z);

  const aft = hull(true, next);
  // The flat stern, with the windows of the captain's cabin and carved wood around them.
  const back = -HALF;
  aft.add(skin((u, v, out) => {
    const up = keelAt(back) + (railAt(back) - keelAt(back)) * u;
    out.set(back - 0.12 - 0.5 * Math.max(0, u - 0.45), up, (v - 0.5) * 2 * beamAt(back) * Math.max(0.03, u) ** 0.55);
  }, 9, 8), PLANKS[1]!);
  for (const [y, count] of [[5.3, 5], [7.1, 4]] as const) {
    for (let i = 0; i < count; i += 1) {
      const z = (i - (count - 1) / 2) * 0.98;
      aft.add(bar(0.14, 1, 0.68).translate(back - 0.4, y, z), HOLE);
      for (const edge of [-1, 1]) aft.add(bar(0.2, 1.15, 0.09).translate(back - 0.45, y, z + edge * 0.38), GILT);
      aft.add(bar(0.17, 1, 0.05).translate(back - 0.44, y, z), GILT).add(bar(0.17, 0.05, 0.7).translate(back - 0.44, y + 0.1, z), GILT);
    }
    for (const edge of [-0.66, 0.66]) aft.add(bar(0.3, 0.16, count * 0.98 + 0.5).translate(back - 0.48, y + edge, 0), GILT);
  }
  // Three lanterns stood above it. One is left.
  aft.add(rod([back - 0.4, 9, 0], [back - 0.7, 10, 0], 0.06, 6), finish.darkSteel).add(turned([[0, 0.12], [0.12, 0.3], [0.7, 0.38], [0.78, 0.42], [1.1, 0.08], [1.25, 0]], 8).translate(back - 0.7, 9.95, 0), GILT);
  aft.add(box(1.3, 4.8, 0.24, 0.05).translate(back - 0.75, 2.9, 0), FRAME);
  // The front of the high deck, a door in it, and the wheel.
  aft.add(bar(0.16, 1.9, beamAt(-8.6) * 1.7).translate(-8.6, 5.9, 0), PLANKS[2]!).add(bar(0.1, 1.5, 0.9).translate(-8.48, 5.7, 0.4), HOLE);
  for (let i = 0; i < 10; i += 1) aft.add(rod([-9.9, 8.35, 0], [-9.9, 8.35 + Math.cos(i * 0.628) * 0.75, Math.sin(i * 0.628) * 0.75], 0.035, 4), SPAR);
  aft.add(cable(Array.from({ length: 13 }, (_, i) => [-9.9, 8.35 + Math.cos(i * 0.5236) * 0.55, Math.sin(i * 0.5236) * 0.55] as Point), 0.055, 24, 5), SPAR).add(bar(0.4, 1.1, 0.3).translate(-10.2, 7.9, 0), FRAME);
  // A mast that still stands, with a yard, a top and the rags of a sail.
  aft.add(turned([[0, 0.36], [13.5, 0.2], [13.5, 0]], 10).translate(-9 + 7.5, 1, 0), SPAR);
  aft.add(turned([[9.9, 0.3], [10.05, 1.15], [10.25, 1.2], [10.25, 0]], 12).translate(-1.5, 0, 0), FRAME);
  aft.add(rod([-1.1, 12.3, -4.6], [-1.1, 12.9, 4.4], 0.14, 7), SPAR);
  for (const side of [-1, 1]) shrouds(aft, [-2.2, railAt(-2.2), side * 3.8], [-1.5, 10.1, side * 0.5], 0.75, next);

  const fore = hull(false, next);
  // The stem, the bowsprit, and a gilded lion's head under it.
  fore.add(cable([[11.6, 0.2, 0], [13.6, 2, 0], [14.7, 4.6, 0], [15.3, 7.7, 0]], 0.3, 12, 6), FRAME);
  fore.add(rod([11, 7, 0], [20.5, 10.6, 0], 0.24, 8), SPAR).add(rod([15.3, 6.4, 0], [18.7, 9.9, 0], 0.05, 4), ROPE);
  fore.add(cable([[15, 5.6, 0], [15.8, 6, 0], [16.4, 6.9, 0], [16.9, 7.2, 0]], 0.28, 10, 7), GILT);
  fore.add(turned([[-0.4, 0], [-0.25, 0.36], [0.1, 0.42], [0.4, 0.26], [0.55, 0]], 10).rotateZ(-1.2).translate(17, 7.35, 0), GILT);
  // The foremast broke off, and its top hangs in the ropes.
  fore.add(turned([[0, 0.34], [9.4, 0.27], [9.9, 0.12], [9.7, 0]], 10).translate(7.6, 1, 0), SPAR);
  fore.add(rod([7.9, 10.4, 0.2], [4.2, 5.9, 4.6], 0.22, 8), SPAR);
  shrouds(fore, [7, railAt(7), -3.7], [7.6, 9.6, -0.3], 0.7, next);
  // An anchor against the bow.
  const iron: Finish = { colour: '#453c33', roughness: 0.75, metalness: 0.4, wear: 1 };
  const [ax, ay, az] = sideAt(11.4, 0.72, -1, 0.5);
  fore.add(rod([ax, ay + 1.4, az], [ax, ay - 1.4, az], 0.1, 7), iron).add(cable([[ax - 0.95, ay - 0.7, az], [ax - 0.6, ay - 1.25, az], [ax, ay - 1.45, az], [ax + 0.6, ay - 1.25, az], [ax + 0.95, ay - 0.7, az]], 0.1, 12, 6), iron).add(rod([ax, ay + 1.1, az - 0.8], [ax, ay + 1.1, az + 0.3], 0.09, 6), iron);

  for (const [solid, spots] of [[aft, [[-12, 0.98], [-7, 1], [-5, 0.98], [-3.4, 0.8], [-10, 0.71], [-13.5, 0.72]]], [fore, [[4, 0.8], [6, 1], [9, 1], [12, 0.98], [8.5, 0.71], [11, 0.72]]]] as const) {
    for (const [x, v] of spots) for (const side of [-1, 1]) {
      const place = sideAt(x + (next() - 0.5) * 1.5, v, side, 0.24);
      if (next() < 0.65) coral(solid, place, 0.9 + next() * 1.1, next);
      else anemone(solid, place, 0.9 + next() * 0.8, next);
    }
  }

  // Between the halves and around them: a long mast in the sand, barrels, jars, guns and planks.
  const sand = new Solid();
  sand.add(rod([-3, 0.35, 6.5], [15, 0.2, 11.5], 0.34, 10), SPAR).add(rod([6.2, 0.25, 4.6], [8.2, 0.5, 13.5], 0.15, 7), SPAR);
  const barrel = (): BufferGeometry => turned([[-0.55, 0], [-0.55, 0.33], [-0.2, 0.42], [0.2, 0.42], [0.55, 0.33], [0.55, 0]], 12);
  for (const [x, z, up] of [[-1.6, 1.8, 0], [0.4, -3.4, 1], [1.3, -2.5, 0], [-2.2, -5.6, 0], [4, 7.4, 1], [-6, 7.2, 0]] as const) {
    const turn = next() * 3;
    const set = (piece: BufferGeometry): BufferGeometry => (up ? piece.rotateZ(0.12) : piece.rotateX(Math.PI / 2)).rotateY(turn).translate(x, up ? 0.45 : 0.3, z);
    sand.add(set(barrel()), PLANKS[2]!);
    for (const y of [-0.35, 0.35]) sand.add(set(turned([[y - 0.04, 0.4], [y + 0.04, 0.4]], 12)), iron);
  }
  for (let i = 0; i < 8; i += 1) sand.add(turned([[-0.5, 0], [-0.42, 0.1], [-0.05, 0.25], [0.2, 0.2], [0.32, 0.08], [0.5, 0.08], [0.54, 0.12]], 10).rotateZ(1.3 + next() * 0.4).rotateY(next() * 6).translate(-0.6 + next() * 3.4, 0.16, 2.6 + next() * 2.6), finish.painted('#a4643c', 0.6));
  for (const [x, z, turn] of [[0.2, -6.4, 0.5], [-4.4, -7.4, 2.4]] as const) sand.join(cannon(false).rotateY(turn).translate(x, -0.02, z));
  for (let i = 0; i < 26; i += 1) sand.add(bar(1 + next() * 2.6, 0.09, 0.36).rotateZ((next() - 0.5) * 0.24).rotateY(next() * 3).translate((next() - 0.5) * 13, 0.1, (next() - 0.5) * 17), PLANKS[i % 5]!);

  return together([
    swaying(placed(aft.build(), SHIP.aft, -8.75)),
    placed(rags(8, 4.4, 'mizzen').translate(-0.9, 12.45, 0), SHIP.aft, -8.75),
    swaying(placed(fore.build(), SHIP.fore, 8.6)),
    swaying(sand.build()),
  ]);
}
