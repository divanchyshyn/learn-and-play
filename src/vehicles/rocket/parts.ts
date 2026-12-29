import { MathUtils } from 'three';
import type { BufferGeometry } from 'three';
import { bar, beam, box, pipe, rod, skin, turned } from '../../three/shapes';
import type { Point } from '../../three/shapes';
import { finish, Solid } from '../../three/solid';
import { slipTilt } from '../../three/harbour/places';

/** A rocket for two that lands on its legs: 10 m high, with its feet at y = 0. */

/** What is painted over when the player chooses another colour. */
export const white = finish.painted('#dfe0da', 0.2);
const black = finish.painted('#16191c', 0.3);
const blue = finish.painted('#1d4c70', 0.2);
const orange = finish.painted('#c0481c', 0.15);
const steel = { ...finish.steel, wear: 0.2 };

const R = 0.8;
/** Between the ways ahead, to the sides and behind. */
const CORNERS = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);
const SIDES = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2);
/** A place around the rocket, `side` metres to the side of that way out. */
const out = (angle: number, r: number, y: number, side = 0): Point =>
  [Math.cos(angle) * r - Math.sin(angle) * side, y, Math.sin(angle) * r + Math.cos(angle) * side];
/** Something made as if it stood out along x, turned to its angle. */
const facing = (geometry: BufferGeometry, angle: number): BufferGeometry => geometry.rotateY(-angle);

/** The bottom of the rocket, with the plate that takes the push of the engine. */
export function body(): BufferGeometry {
  const solid = new Solid()
    .add(turned([[1.86, 0], [1.86, 0.7], [1.6, 0.74], [1.6, R], [2.7, R], [2.7, 0.72], [2.45, 0.68], [2.4, 0]], 36), white)
    .add(turned([[1.62, R + 0.004], [1.63, R + 0.014], [1.93, R + 0.014], [1.94, R + 0.004]], 36), black);
  for (const angle of CORNERS) {
    solid.add(facing(box(0.12, 0.42, 0.34, 0.03).translate(R + 0.03, 2.2, 0), angle), black);
    solid.add(facing(box(0.1, 0.16, 0.26, 0.02).translate(R + 0.03, 1.74, 0), angle), steel);
  }
  return solid.build();
}

export const NOZZLE = 0.42;
export const ENGINE_TOPS: readonly Point[] = [[0.3, 1.86, 0], [-0.3, 1.86, 0]];
export function engine(): BufferGeometry {
  const bell = Array.from({ length: 9 }, (_, i): [number, number] => {
    const u = i / 8;
    return [NOZZLE + u * 0.72, MathUtils.lerp(0.4, 0.13, u ** 1.7)];
  });
  const solid = new Solid()
    .add(turned(bell, 28), finish.darkSteel)
    .add(turned(bell.map(([y, r]): [number, number] => [y, r - 0.015]).reverse(), 28), finish.darkSteel)
    .add(turned([[1.12, 0.13], [1.16, 0.2], [1.4, 0.21], [1.46, 0.15], [1.7, 0.1], [1.7, 0]], 20), steel)
    .add(turned([[1.7, 0], [1.7, 0.42], [1.8, 0.42], [1.8, 0]], 24), steel);
  for (const y of [0.55, 0.72, 0.88]) {
    const r = MathUtils.lerp(0.4, 0.13, ((y - NOZZLE) / 0.72) ** 1.7);
    solid.add(turned([[y - 0.015, r], [y - 0.01, r + 0.018], [y + 0.01, r + 0.018], [y + 0.015, r]], 28), steel);
  }
  // The pumps on each side, with their pipes.
  for (const side of [1, -1]) {
    solid.add(rod([0, 1.22, 0.3 * side], [0, 1.6, 0.3 * side], 0.075, 12), finish.bronze);
    solid.add(rod([0, 1.55, 0.3 * side], [0, 1.74, 0.3 * side], 0.035, 8), steel);
    solid.add(pipe([[0, 1.26, 0.3 * side], [0.2, 1.26, 0.3 * side], [0.2, 1.26, 0.08 * side], [0.1, 1.26, 0.05 * side]], 0.028, 0.05, 6), finish.bronze);
    solid.add(rod([0.05, 1.4, 0.14 * side], [0, 1.4, 0.28 * side], 0.03, 6), steel);
    // Eyes to lift it by.
    solid.add(rod([0.3 * side, 1.78, 0], [0.3 * side, 1.87, 0], 0.03, 8), steel);
  }
  return solid.build();
}

const FOOT = 2.35;
export const LEG_TOPS: readonly Point[] = CORNERS.map((angle) => out(angle, 1.02, 2.36));
export function legs(): BufferGeometry {
  const solid = new Solid();
  for (const angle of CORNERS) {
    solid.add(rod(out(angle, 1, 2.3), out(angle, 1.62, 1.3), 0.085, 12), white);
    solid.add(rod(out(angle, 1.55, 1.42), out(angle, FOOT, 0.14), 0.05, 10), steel);
    for (const side of [1, -1]) solid.add(rod(out(angle, 0.93, 1.74, 0.12 * side), out(angle, 1.95, 0.76, 0.02 * side), 0.036, 8), black);
    solid.add(facing(rod([1, 2.3, -0.16], [1, 2.3, 0.16], 0.055, 10), angle), steel);
    solid.add(facing(rod([0.95, 1.74, -0.16], [0.95, 1.74, 0.16], 0.045, 10), angle), steel);
    solid.add(turned([[0, 0], [0, 0.27], [0.05, 0.3], [0.09, 0.27], [0.15, 0.09], [0.2, 0.07], [0.2, 0]], 18).translate(...out(angle, FOOT, 0)), black);
  }
  return solid.build();
}

export const FUEL_TOPS: readonly Point[] = [0.5, -0.5].map((z) => [0, 4.68, z]);
export function fuel(): BufferGeometry {
  const solid = new Solid().add(turned([[2.5, 0], [2.54, 0.42], [2.7, 0.66], [2.7, R], [4.55, R], [4.55, 0.72], [4.68, 0.52], [4.76, 0.26], [4.78, 0]], 36), steel);
  for (const y of [2.73, 4.5]) solid.add(turned([[y - 0.03, R], [y - 0.03, R + 0.02], [y + 0.03, R + 0.02], [y + 0.03, R]], 36), black);
  for (let i = 0; i < 20; i += 1) solid.add(facing(bar(0.02, 1.7, 0.035).translate(R + 0.004, 3.62, 0), (i / 20) * Math.PI * 2), steel);
  for (const z of [0.5, -0.5]) solid.add(rod([0, 4.6, z], [0, 4.7, z], 0.035, 8), black);
  return solid.build();
}

export const OXYGEN_TOPS: readonly Point[] = [0.5, -0.5].map((z) => [0, 6.72, z]);
export function oxygen(): BufferGeometry {
  const solid = new Solid()
    .add(turned([[4.82, 0], [4.74, 0.55], [4.58, 0.75], [4.55, R], [6.6, R], [6.6, 0.72], [6.7, 0.55], [6.78, 0.28], [6.8, 0]], 36), white)
    .add(turned([[5.62, R + 0.002], [5.63, R + 0.012], [5.87, R + 0.012], [5.88, R + 0.002]], 36), blue);
  for (const y of [4.58, 6.56]) solid.add(turned([[y - 0.03, R], [y - 0.03, R + 0.02], [y + 0.03, R + 0.02], [y + 0.03, R]], 36), black);
  for (const z of [0.5, -0.5]) solid.add(rod([0, 6.64, z], [0, 6.74, z], 0.035, 8), black);
  return solid.build();
}

const PIPES = [{ angle: Math.PI / 2, high: 5.35, r: 0.075 }, { angle: -Math.PI / 2, high: 5.35, r: 0.075 }] as const;
export const PIPE_TOPS: readonly Point[] = PIPES.map(({ angle, high }) => out(angle, R + 0.14, high + 0.07));
/** From the upper tank past the lower one to the engine. */
export function pipes(): BufferGeometry {
  const solid = new Solid();
  for (const { angle, high, r } of PIPES) {
    solid.add(pipe([out(angle, R - 0.06, high), out(angle, R + 0.14, high), out(angle, R + 0.14, 2.06), out(angle, R - 0.06, 2.06)], r, 0.12, 10), finish.bronze);
    solid.add(rod(out(angle, R + 0.05, high - 0.16, 0.17), out(angle, R + 0.05, 2.25, 0.17), 0.028, 6), black);
    for (const y of [2.5, 3.4, 4.3, 5.1]) solid.add(facing(box(0.2, 0.07, 0.44, 0.015).translate(R + 0.07, y, 0.04), angle), black);
  }
  return solid.build();
}

export const COMPUTER_TOPS: readonly Point[] = [0.55, -0.55].map((x) => [x, 7.16, 0]);
export function computer(): BufferGeometry {
  const solid = new Solid().add(turned([[6.6, 0.74], [6.6, R], [7.1, R], [7.1, 0.7], [7.06, 0.68], [7.06, 0]], 36), black);
  for (let i = 0; i < 8; i += 1) {
    const angle = Math.PI / 8 + (i * Math.PI) / 4;
    solid.add(facing(box(0.05, 0.3, 0.3, 0.015).translate(R, 6.85, 0), angle), finish.painted('#4a5258', 0.15));
    for (const side of [-0.07, 0, 0.07]) solid.add(facing(bar(0.02, 0.03, 0.03).translate(R + 0.025, 6.93, side), angle), finish.painted(side ? '#6fd08a' : '#e8b23a', 0));
  }
  for (const x of [0.55, -0.55]) solid.add(rod([x, 7.04, 0], [x, 7.18, 0], 0.03, 8), steel);
  return solid.build();
}

export const LIGHTS: readonly { at: Point; colour: string }[] = CORNERS.map((angle) => ({ at: out(angle, R + 0.2, 2.62), colour: '#ffeccb' }));
export const LIGHT_TOPS: readonly Point[] = CORNERS.map((angle) => out(angle, R + 0.08, 2.74));
export function lights(): BufferGeometry {
  const solid = new Solid();
  for (const angle of CORNERS) {
    solid.add(facing(box(0.12, 0.2, 0.2, 0.02).translate(R + 0.07, 2.63, 0), angle), black);
    solid.add(rod(out(angle, R + 0.12, 2.64), out(angle, R + 0.22, 2.58), 0.085, 14), black);
    solid.add(rod(out(angle, R + 0.215, 2.583), out(angle, R + 0.23, 2.575), 0.068, 14), finish.painted('#ffeccb', 0));
  }
  return solid.build();
}

export const FIN_TOPS: readonly Point[] = SIDES.map((angle) => out(angle, R + 0.12, 6.3));
/** Four grids that steer it in the air on its way down. */
export function fins(): BufferGeometry {
  const solid = new Solid();
  const [near, far, wide] = [R + 0.2, R + 0.86, 0.36];
  for (const angle of SIDES) {
    solid.add(facing(box(0.24, 0.22, 0.3, 0.03).translate(R + 0.1, 6.19, 0), angle), black);
    for (const x of [near, far]) solid.add(facing(bar(0.03, 0.12, wide * 2).translate(x, 6.19, 0), angle), steel);
    for (const z of [-wide, wide]) solid.add(facing(bar(far - near, 0.12, 0.03).translate((near + far) / 2, 6.19, z), angle), steel);
    for (const k of [-0.5, 0, 0.5]) {
      solid.add(facing(bar(far - near, 0.1, 0.018).translate((near + far) / 2, 6.19, k * wide), angle), steel);
      solid.add(facing(bar(0.018, 0.1, wide * 2).translate((near + far) / 2 + (k * (far - near)) / 2, 6.19, 0), angle), steel);
    }
  }
  return solid.build();
}

export const THRUSTER_TOPS: readonly Point[] = CORNERS.map((angle) => out(angle, R + 0.07, 7.02));
/** Small jets that keep it straight. */
export function thrusters(): BufferGeometry {
  const solid = new Solid();
  for (const angle of CORNERS) {
    solid.add(facing(box(0.16, 0.32, 0.3, 0.04).translate(R + 0.07, 6.86, 0), angle), white);
    for (const side of [1, -1]) {
      solid.add(rod(out(angle, R + 0.08, 6.86, 0.13 * side), out(angle, R + 0.08, 6.86, 0.24 * side), 0.05, 10), finish.darkSteel);
    }
    solid.add(rod(out(angle, R + 0.12, 6.86), out(angle, R + 0.2, 6.86), 0.045, 10), finish.darkSteel);
  }
  return solid.build();
}

export const SEAT_TOPS: readonly Point[] = [0.27, -0.27].map((z) => [-0.2, 8.02, z]);
export function seats(): BufferGeometry {
  const solid = new Solid().add(turned([[7.1, 0], [7.1, 0.62], [7.15, 0.62], [7.15, 0]], 28), steel);
  const cloth = { ...finish.rubber, colour: '#3d4a55' };
  for (const z of [0.27, -0.27]) {
    solid.add(box(0.42, 0.1, 0.38, 0.03).translate(0.02, 7.38, z), cloth);
    solid.add(box(0.1, 0.52, 0.38, 0.03).rotateZ(0.12).translate(-0.18, 7.64, z), cloth);
    solid.add(box(0.08, 0.16, 0.22, 0.03).translate(-0.2, 7.94, z), cloth);
    solid.add(rod([0, 7.14, z], [0, 7.36, z], 0.05, 8), steel);
    for (const side of [-0.1, 0.1]) solid.add(beam([-0.1, 7.84, z + side], [0, 7.44, z + side], 0.012, 0.04), orange);
  }
  return solid.build();
}

/** The radius of the capsule at a height. */
const cone = (y: number): number => 0.82 - (y - 7.2) * 0.28;
export const CAPSULE_TOPS: readonly Point[] = [0.3, -0.3].map((z) => [0, 8.76, z]);
export function capsule(): BufferGeometry {
  const solid = new Solid()
    .add(turned([[7.1, 0.76], [7.1, 0.82], [7.2, 0.82], [8.66, cone(8.66)], [8.7, 0.37], [8.7, 0]], 40), white)
    .add(turned([[7.12, 0.824], [7.13, 0.834], [7.22, 0.834], [7.24, cone(7.24) + 0.003]], 40), black);
  // Where the hatch goes.
  solid.add(patch(7.36, 8.1, 0.36, 0.006), black);
  for (const angle of [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (3 * Math.PI) / 2, (7 * Math.PI) / 4]) {
    // Straight out from the slanting wall.
    const at = (deep: number): Point => out(angle, cone(7.85) + deep * 0.963, 7.85 + deep * 0.27);
    solid.add(rod(at(-0.03), at(0.03), 0.15, 20), steel).add(rod(at(0), at(0.036), 0.112, 20), finish.glass);
  }
  for (const z of [0.3, -0.3]) solid.add(rod([0, 8.68, z], [0, 8.78, z], 0.03, 8), steel);
  return solid.build();
}
/** A piece of the wall of the capsule, in front. */
function patch(low: number, high: number, half: number, up: number): BufferGeometry {
  return skin((u, v, at) => {
    const y = MathUtils.lerp(low, high, u);
    const angle = MathUtils.lerp(-half, half, v);
    at.set(Math.cos(angle) * (cone(y) + up), y, Math.sin(angle) * (cone(y) + up));
  }, 2, 8);
}

export const HATCH_TOP: Point = [cone(8.05) + 0.03, 8.08, 0];
export function hatch(): BufferGeometry {
  const solid = new Solid().add(patch(7.4, 8.06, 0.32, 0.03), blue);
  const edge = (y: number, angle: number): Point => out(angle, cone(y) + 0.018, y);
  for (const angle of [-0.32, 0.32]) solid.add(rod(edge(7.4, angle), edge(8.06, angle), 0.022, 6), steel);
  for (const y of [7.4, 8.06]) for (const k of [-1, 0]) solid.add(rod(edge(y, k * 0.32), edge(y, (k + 1) * 0.32), 0.022, 6), steel);
  const middle = (deep: number, y: number): Point => [cone(y) + 0.03 + deep * 0.963, y + deep * 0.27, 0];
  solid.add(rod(middle(-0.02, 7.86), middle(0.025, 7.86), 0.105, 18), steel).add(rod(middle(0, 7.86), middle(0.03, 7.86), 0.075, 18), finish.glass);
  solid.add(rod([cone(7.56) + 0.07, 7.56, -0.1], [cone(7.56) + 0.07, 7.56, 0.1], 0.018, 6), steel);
  for (const z of [-0.09, 0.09]) solid.add(rod([cone(7.56), 7.56, z], [cone(7.56) + 0.07, 7.56, z], 0.014, 6), steel);
  return solid.build();
}

export const PARACHUTE_TOP: Point = [0, 9.2, 0];
/** Folded into three bags. */
export function parachute(): BufferGeometry {
  const solid = new Solid().add(turned([[8.7, 0], [8.7, 0.32], [8.75, 0.32], [8.75, 0]], 24), steel).add(rod([0, 8.7, 0], [0, 9.22, 0], 0.03, 8), steel);
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    solid.add(turned([[8.74, 0.05], [8.76, 0.12], [8.88, 0.142], [9, 0.12], [9.06, 0.05], [9.06, 0]], 14).translate(...out(angle, 0.155, 0)), orange);
    solid.add(turned([[8.86, 0.142], [8.86, 0.15], [8.9, 0.15], [8.9, 0.142]], 14).translate(...out(angle, 0.155, 0)), black);
  }
  return solid.build();
}

export const NOSE_TOP: Point = [0, 10.28, 0];
export function nose(): BufferGeometry {
  const profile = Array.from({ length: 12 }, (_, i): [number, number] => {
    const u = i / 11;
    return [8.68 + u * 1.32, 0.41 * Math.sqrt(1 - u ** 1.75)];
  });
  return new Solid()
    .add(turned(profile, 32), blue)
    .add(turned([[8.66, 0.41], [8.66, 0.43], [8.74, 0.43], [8.75, 0.405]], 32), steel)
    .add(rod([0, 9.95, 0], [0, 10.3, 0], 0.016, 8), steel)
    .build();
}

const green = finish.painted('#3d5a4e', 0.8);
/** The slip slopes under it, so the wheels do not stand at the same height. */
export function cradle(): BufferGeometry {
  const solid = new Solid();
  const ground = (x: number): number => x * Math.tan(slipTilt);
  for (const z of [-1.6, 1.6]) {
    solid.add(beam([-2.7, ground(-2.7) - 0.62, z], [2.7, ground(2.7) - 0.62, z], 0.3, 0.3), green);
    for (const x of [-2.2, -0.8, 0.8, 2.2]) solid.add(rod([x, ground(x) - 0.92, z - 0.09], [x, ground(x) - 0.92, z + 0.09], 0.2, 14), finish.darkSteel);
    for (const x of [-2, 0, 2]) solid.add(beam([x, ground(x) - 0.6, z], [x, -0.16, z], 0.24, 0.24), green);
  }
  for (const x of [-2, 0, 2]) solid.add(beam([x, -0.24, -2], [x, -0.24, 2], 0.2, 0.24), green);
  // A deck for its feet, and four posts under its edge.
  solid.add(box(4.6, 0.12, 4.6, 0.02).translate(0, -0.07, 0), finish.timber);
  for (const angle of CORNERS) {
    solid.add(rod(out(angle, 0.74, -0.02), out(angle, 0.74, 1.52), 0.06, 10), green);
    solid.add(rod(out(angle, 1.15, 0), out(angle, 0.76, 0.95), 0.04, 8), green);
    solid.add(rod(out(angle, 0.75, 1.5), out(angle, 0.75, 1.6), 0.1, 12), finish.rubber);
  }
  solid.add(turned([[-0.01, 0.55], [0.03, 0.55], [0.03, 0.4], [0.16, 0.05], [0.18, 0]], 20), finish.darkSteel);
  return solid.build();
}

/** The deck is this high above the sea. */
export const DECK = 1.3;
/** A barge to land on, with a ring around the middle. */
export function barge(): BufferGeometry {
  const solid = new Solid()
    .add(box(13, 1.5, 10, 0.12).translate(0, -0.78, 0), black)
    .add(box(12.9, 0.9, 9.9, 0.1).translate(0, -1.75, 0), finish.painted('#7a2a1c', 0.5))
    .add(bar(12.4, 0.02, 9.4).translate(0, -0.03, 0), finish.painted('#3a4044', 0.6));
  const ring = (from: number, to: number) => turned([[-0.02, to], [-0.008, to], [-0.008, from], [-0.02, from]], 48);
  solid.add(ring(3.2, 3.5), white).add(ring(0.9, 1.05), white);
  for (const angle of SIDES) solid.add(facing(bar(1.5, 0.012, 0.16).translate(2.15, -0.014, 0), angle), white);
  for (const x of [-6.2, 6.2]) for (const z of [-4.7, 4.7]) {
    solid.add(rod([x, 0, z], [x, 0.3, z], 0.11, 10), steel).add(rod([x, 0.24, z - 0.16], [x, 0.24, z + 0.16], 0.05, 8), steel);
  }
  for (const side of [1, -1]) {
    for (const x of [-4.5, -1.5, 1.5, 4.5]) solid.add(turned([[-0.12, 0.2], [-0.12, 0.42], [0.12, 0.42], [0.12, 0.2]], 14).rotateX(Math.PI / 2).translate(x, -0.75, 5.1 * side), finish.rubber);
    solid.add(bar(12.8, 0.12, 0.12).translate(0, 0.02, 4.92 * side), finish.painted('#c98a10', 0.4));
  }
  // The box with its own small engine, behind.
  solid.add(box(1.4, 1.3, 2.2, 0.05).translate(-5.4, 0.62, 0), white).add(bar(1.42, 0.16, 2.22).translate(-5.4, 0.95, 0), blue);
  solid.add(rod([-5.8, 1.2, 0.8], [-5.8, 2.7, 0.8], 0.03, 8), steel).add(rod([-5.8, 2.7, 0.8], [-5.8, 2.84, 0.8], 0.07, 10), orange);
  return solid.build();
}
