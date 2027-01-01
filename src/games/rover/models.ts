import { TetrahedronGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { container, finish, paint, placed, Solid } from '../../three';
import type { Point } from '../../three';
import { bar, beam, box, cable, rod, turned } from '../../three/shapes';
import type { Yard } from './rules';

/** Metres from the middle of one tile to the next, and how high a tile stands above the quay. */
export const TILE = 3;
export const STEP = 0.1;

const steel = finish.darkSteel;
const yellow = finish.painted(paint.safetyYellow, 0.45);

/** The middle of a tile, with the whole grid around the origin. */
export function placeOf({ wide, high }: Pick<Yard, 'wide' | 'high'>, tile: number): [x: number, z: number] {
  return [((tile % wide) - (wide - 1) / 2) * TILE, (Math.floor(tile / wide) - (high - 1) / 2) * TILE];
}

const SLEEPERS = ['#8a6d4c', '#6f573c', '#7d6244', '#94754f'] as const;
/** A bolt in each corner of a plate. */
function corners(solid: Solid, x: number, z: number, out: number, lift = 0): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid.add(turned([[0, 0.055], [0.012, 0.055], [0.012, 0.034], [0.036, 0.034], [0.036, 0]], 6).translate(x + sx * out, STEP + lift, z + sz * out), finish.steel);
}

/** Every tile in one piece: charging plates, rough ground, and containers where nobody can drive. */
export function ground(yard: Pick<Yard, 'wide' | 'high' | 'tiles'>): BufferGeometry {
  const solid = new Solid();
  const walls: BufferGeometry[] = [];
  const half = TILE / 2 - 0.08;
  yard.tiles.forEach((tile, i) => {
    const [x, z] = placeOf(yard, i);
    if (tile === 'wall') {
      walls.push(placed(container(i % 2 ? '#7c3426' : '#23506b').scale(0.45, 0.45, 0.45), [x, 0, z - 0.62]), placed(container(i % 2 ? '#8d6a24' : '#3f5f4c').scale(0.45, 0.45, 0.45), [x, 0, z + 0.62]));
      return;
    }
    const gives = tile !== null && ('by' in tile ? tile.by > 0 : 'times' in tile);
    if (tile === null) {
      solid.add(box(half * 2, STEP, half * 2, 0.02).translate(x, STEP / 2, z), finish.painted('#8d8f8a', 0.7));
      // Chequer plate: raised bars that lie across each other, and a bolt in every corner.
      for (let a = 0; a < 11; a += 1) for (let b = 0; b < 11; b += 1) solid.add(bar(0.12, 0.008, 0.024).rotateY((a + b) % 2 ? 0.785 : -0.785).translate(x + (a - 5) * 0.235, STEP + 0.002, z + (b - 5) * 0.235), finish.painted('#9b9d97', 0.6));
      corners(solid, x, z, half - 0.1);
    } else if (gives) {
      // A charging plate: a coil under a grating, in a yellow frame.
      solid.add(box(half * 2, STEP, half * 2, 0.02).translate(x, STEP / 2, z), finish.painted('#1f5140', 0.4));
      for (const side of [-1, 1]) {
        solid.add(bar(half * 2, 0.03, 0.12).translate(x, STEP + 0.01, z + side * (half - 0.08)), yellow);
        solid.add(bar(0.12, 0.03, half * 2).translate(x + side * (half - 0.08), STEP + 0.01, z), yellow);
      }
      // The coil, wound in copper, with its feed from the edge.
      for (const r of [0.56, 0.5, 0.44, 0.38, 0.32]) solid.add(turned([[0, r], [0.022, r - 0.006], [0.022, r - 0.032], [0, r - 0.038]], 30).translate(x, STEP, z - 0.55), finish.bronze);
      solid.add(turned([[0, 0.15], [0.035, 0.14], [0.04, 0.1], [0.04, 0]], 20).translate(x, STEP, z - 0.55), steel);
      for (let k = 0; k < 6; k += 1) solid.add(bar(0.06, 0.03, 0.3).translate(0, 0, 0.44).rotateY((k / 6) * Math.PI * 2).translate(x, STEP + 0.014, z - 0.55), finish.painted('#15181a', 0.2));
      for (const dx of [-0.06, 0.06]) solid.add(rod([x + dx, STEP + 0.012, z - 0.55 - 0.55], [x + dx, STEP + 0.012, z - half + 0.15], 0.022, 6), finish.rubber);
      // Grooves in the plate, black and yellow corners, and bolts.
      for (let k = 0; k < 7; k += 1) solid.add(bar(1.0, 0.006, 0.03).translate(x - 0.72, STEP + 0.002, z + 0.25 + k * 0.13), finish.painted('#143a2d', 0.3));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 3; k += 1) solid.add(bar(0.06, 0.004, 0.122).translate(x + sx * (half - 0.25 - k * 0.13), STEP + 0.027, z + sz * (half - 0.08)), finish.painted('#1b1f21', 0.2));
      corners(solid, x, z, half - 0.08, 0.025);
    } else {
      // Rough ground: sleepers that cost power to climb.
      solid.add(box(half * 2, STEP * 0.7, half * 2, 0.02).translate(x, STEP * 0.35, z), finish.painted('#3b3532', 0.9));
      for (let k = 0; k < 4; k += 1) solid.add(box(half * 1.9, 0.11, 0.26, 0.02).rotateY(((i * 7 + k * 5) % 5 - 2) * 0.012).translate(x, STEP * 0.7 + 0.04, z - half + 0.25 + k * 0.36), { ...finish.timber, colour: SLEEPERS[(i + k * 2) % SLEEPERS.length]! });
      // Spikes and plates at the ends of the sleepers, a worn rail between them, and broken stone.
      for (let k = 0; k < 4; k += 1) for (const side of [-1, 1]) {
        solid.add(bar(0.2, 0.012, 0.18).translate(x + side * 1.05, STEP * 0.7 + 0.1, z - half + 0.25 + k * 0.36), steel);
        for (const dz of [-0.05, 0.05]) solid.add(bar(0.035, 0.03, 0.035).translate(x + side * (1.05 + dz), STEP * 0.7 + 0.115, z - half + 0.25 + k * 0.36 + dz), finish.steel);
      }
      for (let k = 0; k < 80; k += 1) {
        const [u, v] = [(k * 0.618 + i * 0.37) % 1, (k * 0.755 + i * 0.13) % 1];
        // Clear of the sign.
        if (u > 0.42 && v > 0.55) continue;
        const size = 0.05 + ((k * 7 + i) % 6) * 0.014;
        solid.add(new TetrahedronGeometry(size).rotateX(k * 1.7).rotateY(k * 2.3).translate(x + (u - 0.5) * half * 1.86, STEP * 0.7 + size * 0.2, z + (v - 0.5) * half * 1.86), finish.painted(['#6a6560', '#57524e', '#7b756d'][k % 3]!, 0.5));
      }
    }
  });
  return mergeGeometries([solid.build(), ...walls]);
}

export const WHEEL = 0.27;
export const AXLES = [-0.82, 0, 0.82] as const;

/** The rover without its wheels, driving along +x. Its wheels stand on y = 0. */
export function rover(): BufferGeometry {
  const solid = new Solid();
  const shell = finish.painted('#d9d8cf', 0.35);
  solid.add(box(1.75, 0.3, 0.86, 0.06).translate(0, 0.62, 0), shell);
  solid.add(box(1.5, 0.05, 0.98, 0.02).translate(-0.1, 0.8, 0), finish.painted('#1d2c40', 0.1));
  for (const x of [-0.6, -0.23, 0.14, 0.5]) solid.add(bar(0.015, 0.055, 0.96).translate(x, 0.802, 0), finish.steel);
  // Cells of the solar panel with their thin silver lines, in a frame on struts.
  const cell = { ...finish.painted('#142a52', 0), roughness: 0.18, metalness: 0.35 };
  for (let a = 0; a < 8; a += 1) {
    for (let b = 0; b < 5; b += 1) {
      const [cx, cz] = [-0.1 + (a - 3.5) * 0.182, (b - 2) * 0.186];
      solid.add(bar(0.168, 0.006, 0.172).translate(cx, 0.8285, cz), cell);
      for (const dx of [-0.04, 0.04]) solid.add(bar(0.004, 0.002, 0.172).translate(cx + dx, 0.8325, cz), finish.steel);
    }
  }
  for (const side of [-1, 1]) solid.add(bar(1.54, 0.04, 0.025).translate(-0.1, 0.81, side * 0.49), finish.steel).add(bar(0.025, 0.04, 0.98).translate(-0.1 + side * 0.76, 0.81, 0), finish.steel);
  // Hatches with screws, a handle, vents, and foil around the warm box.
  for (const side of [-1, 1]) {
    const z = side * 0.432;
    for (const x of [-0.58, -0.02]) {
      solid.add(box(0.44, 0.19, 0.016, 0.006).translate(x, 0.62, z), finish.painted('#c4c3ba', 0.3));
      for (const dx of [-0.19, 0.19]) for (const dy of [-0.068, 0.068]) solid.add(rod([x + dx, 0.62 + dy, z], [x + dx, 0.62 + dy, z + side * 0.014], 0.011, 6), finish.steel);
    }
    for (let k = 0; k < 4; k += 1) solid.add(bar(0.14, 0.014, 0.01).translate(0.52, 0.57 + k * 0.03, z), finish.painted('#1b1f21', 0.1));
    solid.add(bar(1.4, 0.05, 0.02).translate(-0.05, 0.492, z), { ...finish.bronze, colour: '#c99a3c', roughness: 0.22 });
  }
  // The box at the front: a bumper, screws and lamps in rings.
  solid.add(cable([[1.06, 0.5, -0.36], [1.16, 0.5, -0.3], [1.18, 0.5, 0], [1.16, 0.5, 0.3], [1.06, 0.5, 0.36]], 0.022, 20, 8), finish.steel);
  for (const z of [-0.3, 0.3]) for (const y of [0.53, 0.67]) solid.add(rod([1.06, y, z], [1.082, y, z], 0.016, 6), finish.steel);
  for (const z of [-0.22, 0.22]) solid.add(turned([[0, 0.088], [0.045, 0.088], [0.05, 0.07], [0.03, 0.068]], 18).rotateZ(-Math.PI / 2).translate(1.06, 0.6, z), steel);
  solid.add(box(0.3, 0.2, 0.7, 0.04).translate(0.92, 0.6, 0), yellow);
  for (const side of [-1, 1]) {
    // Rocker and bogie, that keep all six wheels on the ground.
    const z = side * 0.56;
    solid.add(beam([0.82, WHEEL + 0.02, z], [0.2, 0.62, z], 0.08), steel).add(beam([0.2, 0.62, z], [-0.42, 0.5, z], 0.08), steel);
    solid.add(beam([-0.42, 0.5, z], [0, WHEEL + 0.02, z], 0.07), steel).add(beam([-0.42, 0.5, z], [-0.82, WHEEL + 0.02, z], 0.07), steel);
    solid.add(rod([0.2, 0.62, side * 0.4], [0.2, 0.62, side * 0.62], 0.06, 14), finish.steel);
    // Joints with bolts, motors at the wheels, springs, and the cables to them.
    for (const [jx, jy] of [[0.2, 0.62], [-0.42, 0.5]] as const) solid.add(turned([[0, 0.085], [0.03, 0.085], [0.045, 0.06], [0.045, 0.03], [0.065, 0.03], [0.065, 0]], 16).rotateX(side * Math.PI / 2).translate(jx, jy, side * 0.6), finish.bronze);
    for (const wx of AXLES) {
      solid.add(rod([wx, WHEEL, side * 0.46], [wx, WHEEL, side * 0.6], 0.085, 16), finish.painted('#b9bab2', 0.2)).add(turned([[-0.012, 0.06], [-0.012, 0.096], [0.012, 0.096], [0.012, 0.06]], 16).rotateX(Math.PI / 2).translate(wx, WHEEL, side * 0.5), finish.bronze);
    }
    for (const wire of [[[0.5, 0.56, 0.44], [0.66, 0.53, 0.53], [0.8, 0.42, 0.52], [0.82, WHEEL + 0.07, 0.5]], [[-0.2, 0.52, 0.44], [-0.3, 0.6, 0.55], [-0.62, 0.48, 0.52], [-0.82, WHEEL + 0.07, 0.5]], [[-0.1, 0.5, 0.44], [-0.14, 0.44, 0.53], [-0.04, 0.38, 0.52], [0, WHEEL + 0.07, 0.5]]] as const) {
      solid.add(cable(wire.map(([a, b, c]): Point => [a, b, side * c]), 0.011, 14, 5), finish.rubber);
    }
    solid.add(cable(Array.from({ length: 41 }, (_, k): Point => {
      const t = k / 40;
      return [0.42 + t * 0.2 + Math.cos(k * 1.26) * 0.025, 0.66 - t * 0.14, z + side * 0.065 + Math.sin(k * 1.26) * 0.025];
    }), 0.007, 110, 4), finish.steel);
    solid.add(rod([1.05, 0.6, side * 0.22], [1.09, 0.6, side * 0.22], 0.07, 12), finish.painted('#f3ead2', 0));
  }
  // Mast with two cameras, an antenna and an arm.
  solid.add(rod([0.62, 0.78, 0], [0.62, 1.35, 0], 0.045, 10), finish.steel);
  solid.add(box(0.2, 0.17, 0.46, 0.03).translate(0.64, 1.42, 0), shell);
  for (const z of [-0.13, 0.13]) {
    solid.add(turned([[0, 0.072], [0.07, 0.072], [0.085, 0.064], [0.06, 0.056], [0.05, 0.03]], 20).rotateZ(-Math.PI / 2).translate(0.73, 1.42, z), steel);
    solid.add(turned([[0, 0.056], [0.012, 0.04], [0.02, 0]], 18).rotateZ(-Math.PI / 2).translate(0.775, 1.42, z), { ...finish.glass, colour: '#3a3f6a' });
  }
  solid.add(rod([0.74, 1.42, 0], [0.755, 1.42, 0], 0.018, 10), finish.painted('#c0281a', 0)).add(box(0.24, 0.02, 0.5, 0.008).translate(0.65, 1.515, 0), steel);
  solid.add(turned([[0.79, 0.095], [0.82, 0.095], [0.84, 0.06], [0.9, 0.055], [0.92, 0.045]], 16).translate(0.62, 0, 0), steel).add(turned([[1.29, 0.045], [1.3, 0.065], [1.34, 0.065], [1.35, 0.045]], 16).translate(0.62, 0, 0), steel);
  solid.add(cable([[0.55, 0.82, 0.03], [0.55, 1, 0.045], [0.57, 1.2, 0.04], [0.55, 1.38, 0.03]], 0.01, 12, 5), finish.rubber);
  solid.add(rod([-0.72, 0.8, 0.3], [-0.8, 1.55, 0.3], 0.014, 5), steel);
  solid.add(cable([[0.95, 0.7, -0.3], [1.15, 0.95, -0.3], [1.4, 0.7, -0.3], [1.42, 0.45, -0.3]], 0.035, 14, 6), finish.steel);
  // The gripper at the end of the arm, and its joints.
  for (const [x, y] of [[0.95, 0.7], [1.15, 0.93], [1.4, 0.7]] as const) solid.add(rod([x, y, -0.36], [x, y, -0.24], 0.05, 12), steel);
  for (const dz of [-0.05, 0.05]) solid.add(beam([1.42, 0.46, -0.3 + dz * 0.6], [1.45, 0.38, -0.3 + dz], 0.025, 0.02), finish.bronze).add(beam([1.45, 0.38, -0.3 + dz], [1.46, 0.3, -0.3 + dz * 0.4], 0.025, 0.02), finish.bronze);
  // The battery, with cooling fins, a handle and its plug.
  solid.add(box(0.36, 0.24, 0.3, 0.03).translate(-0.7, 0.92, -0.18), finish.painted('#a5301e', 0.3));
  for (let k = 0; k < 7; k += 1) solid.add(bar(0.012, 0.15, 0.31).translate(-0.82 + k * 0.04, 0.93, -0.18), finish.painted('#8a2617', 0.2));
  solid.add(cable([[-0.8, 1.04, -0.18], [-0.79, 1.1, -0.18], [-0.7, 1.11, -0.18], [-0.61, 1.1, -0.18], [-0.6, 1.04, -0.18]], 0.012, 12, 6), steel);
  solid.add(rod([-0.52, 0.94, -0.18], [-0.47, 0.94, -0.18], 0.035, 12), yellow).add(cable([[-0.47, 0.94, -0.18], [-0.38, 0.95, -0.16], [-0.33, 0.88, -0.1], [-0.33, 0.83, -0.08]], 0.014, 12, 6), finish.rubber);
  solid.add(turned([[0, 0.05], [0.03, 0.05], [0.05, 0.025], [0.06, 0]], 12).translate(-0.72, 0.8, 0.3), steel).add(turned([[-0.02, 0], [0, 0.022], [0.02, 0]], 8).translate(-0.8, 1.56, 0.3), finish.bronze);
  return solid.build();
}

/** Two wheels with cleats on one axle, turning around z. */
export function wheels(): BufferGeometry {
  const solid = new Solid();
  for (const side of [-1, 1]) {
    const z = side * 0.72;
    solid.add(turned([[-0.12, 0], [-0.12, WHEEL - 0.03], [-0.09, WHEEL], [0.09, WHEEL], [0.12, WHEEL - 0.03], [0.12, 0]], 18).rotateX(Math.PI / 2).translate(0, 0, z), finish.rubber);
    // A rim with spokes and bolts, and cleats that meet in an arrow.
    solid.add(turned([[0.1, 0.2], [0.128, 0.2], [0.134, 0.185], [0.134, 0.17], [0.11, 0.16]], 22).rotateX(side * Math.PI / 2).translate(0, 0, z), finish.steel);
    solid.add(turned([[0.1, 0.075], [0.15, 0.07], [0.165, 0.045], [0.165, 0]], 16).rotateX(side * Math.PI / 2).translate(0, 0, z), yellow);
    for (let k = 0; k < 6; k += 1) {
      const turn = (k / 6) * Math.PI * 2;
      solid.add(bar(0.11, 0.032, 0.016).translate(0.12, 0, 0).rotateZ(turn).translate(0, 0, z + side * 0.126), finish.steel);
      solid.add(rod([Math.cos(turn) * 0.055, Math.sin(turn) * 0.055, z + side * 0.15], [Math.cos(turn) * 0.055, Math.sin(turn) * 0.055, z + side * 0.17], 0.009, 6), steel);
    }
    for (let k = 0; k < 14; k += 1) for (const half of [-1, 1]) solid.add(bar(0.035, 0.035, 0.135).rotateY(half * 0.45).translate(0, WHEEL + 0.004, half * 0.058).rotateZ((k / 14) * Math.PI * 2).translate(0, 0, z), finish.rubber);
  }
  return solid.build();
}

/** Where the sign of the station is, and how far it leans back. */
export const SIGN = { at: [0.6, 3.1, -0.93] as Point, lean: -0.35 } as const;
/** The lamp on top of the charger. */
export const LAMP: Point = [-0.35, 2.12, -1];

/** The charging station: a charger and a sign on the far side of its tile. */
export function station(): BufferGeometry {
  const solid = new Solid();
  solid.add(box(1.9, 0.16, 0.6, 0.03).translate(0, STEP + 0.08, -1), finish.painted('#7f827c', 0.7));
  solid.add(box(0.8, 1.7, 0.42, 0.05).translate(-0.35, 1.1, -1), finish.painted('#1f5140', 0.3));
  solid.add(box(0.5, 0.36, 0.04, 0.02).translate(-0.35, 1.55, -0.78), finish.glass);
  // A frame around the screen, a bar that shows charge, keys, vents, seams, and bolts in the foot.
  for (const dy of [-0.2, 0.2]) solid.add(bar(0.58, 0.035, 0.05).translate(-0.35, 1.55 + dy, -0.775), steel);
  for (const dx of [-0.27, 0.27]) solid.add(bar(0.035, 0.43, 0.05).translate(-0.35 + dx, 1.55, -0.775), steel);
  for (let k = 0; k < 6; k += 1) solid.add(bar(0.045, 0.05 + k * 0.026, 0.008).translate(-0.52 + k * 0.068, 1.45 + k * 0.013, -0.756), finish.painted(k < 4 ? '#8dffb0' : '#2c5b49', 0));
  for (let k = 0; k < 3; k += 1) solid.add(rod([-0.5 + k * 0.15, 1.29, -0.79], [-0.5 + k * 0.15, 1.29, -0.765], 0.032, 14), finish.painted(['#1d6343', '#d9a11f', '#a5301e'][k]!, 0));
  for (let k = 0; k < 6; k += 1) solid.add(bar(0.5, 0.018, 0.02).translate(-0.35, 0.42 + k * 0.055, -0.785), finish.painted('#12211c', 0.1));
  for (const dx of [-0.34, 0.34]) for (const y of [0.36, 1.06, 1.82]) solid.add(rod([-0.35 + dx, y, -0.79], [-0.35 + dx, y, -0.772], 0.016, 6), finish.steel);
  for (const x of [-0.85, 0.3, 0.85]) solid.add(turned([[0, 0.05], [0.012, 0.05], [0.012, 0.03], [0.04, 0.03], [0.04, 0]], 6).translate(x, STEP + 0.16, -0.78), finish.steel);
  solid.add(turned([[0.18, 0.13], [0.21, 0.13], [0.23, 0.07], [0.3, 0.06]], 14).translate(0.6, STEP - 0.02, -1.1), steel);
  // A post on each side, striped, so that nobody drives into it.
  for (const x of [-1.15, 1.15]) for (let k = 0; k < 5; k += 1) solid.add(rod([x, STEP + k * 0.13, -0.95], [x, STEP + (k + 1) * 0.13, -0.95], 0.065, 16), k % 2 ? finish.painted('#1b1f21', 0.3) : yellow);
  solid.add(box(0.84, 0.1, 0.46, 0.03).translate(-0.35, 1.93, -1), yellow).add(box(0.62, 0.05, 0.03, 0.01).translate(-0.35, 1.2, -0.785), yellow);
  solid.add(turned([[0, 0.09], [0.04, 0.09], [0.05, 0.06], [0.14, 0.05], [0.17, 0]], 14).translate(-0.35, 1.97, -1), finish.glass);
  // The holder for the plug, on the side of the charger.
  solid.add(box(0.1, 0.3, 0.2, 0.02).translate(0.09, 1.35, -0.95), steel);
  // The post ends behind the sign, and a plate that leans with it carries it.
  const [x, y, z] = SIGN.at;
  solid.add(rod([x, 0.2, z - 0.17], [x, y, z - 0.17], 0.05, 10), finish.steel);
  solid.add(box(0.44, 0.44, 0.04, 0.01).translate(0, 0, -0.05).rotateX(SIGN.lean).translate(x, y, z), steel).add(rod([x, y - 0.02, z - 0.2], [x, y, z - 0.05], 0.06, 10), steel);
  return solid.build();
}

/** Its cable: with the plug in its holder, or in the deck of the rover in the middle of the tile. */
export function charger(connected: boolean): BufferGeometry {
  const line: Point[] = connected
    ? [[0.02, 0.7, -0.92], [0.3, 0.75, -0.8], [0.32, 1.25, -0.6], [0.12, 1.4, -0.4], [0, 1.02, -0.3]]
    : [[0.02, 0.7, -0.92], [0.22, 0.45, -0.86], [0.4, 0.5, -0.82], [0.4, 0.95, -0.84], [0.2, 1.2, -0.88], [0.17, 1.32, -0.9]];
  const solid = new Solid().add(cable(line, 0.045, 18, 7), finish.rubber);
  // The plug, in the deck of the rover or in its holder.
  if (connected) solid.add(rod([0, STEP + 0.8, -0.3], [0, 1.06, -0.3], 0.09, 12), yellow);
  else solid.add(rod([0.17, 1.26, -0.9], [0.16, 1.5, -0.91], 0.06, 12), yellow);
  return solid.build();
}

/** The planned path as a painted line just above the tiles. */
export function track(points: readonly Point[]): BufferGeometry {
  const solid = new Solid();
  const white = finish.painted('#f0b429', 0);
  points.forEach((point, i) => {
    const before = points[i - 1];
    solid.add(turned([[0, 0.17], [0.03, 0.15], [0.03, 0]], 16).translate(...point), white);
    if (before) solid.add(beam(before, point, 0.16, 0.05), white);
  });
  return solid.build();
}
