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
    } else if (gives) {
      // A charging plate: a coil under a grating, in a yellow frame.
      solid.add(box(half * 2, STEP, half * 2, 0.02).translate(x, STEP / 2, z), finish.painted('#1f5140', 0.4));
      for (const side of [-1, 1]) {
        solid.add(bar(half * 2, 0.03, 0.12).translate(x, STEP + 0.01, z + side * (half - 0.08)), yellow);
        solid.add(bar(0.12, 0.03, half * 2).translate(x + side * (half - 0.08), STEP + 0.01, z), yellow);
      }
      for (const r of [0.5, 0.34]) solid.add(turned([[0, r], [0.03, r], [0.03, r - 0.07], [0, r - 0.07]], 24).translate(x, STEP, z - 0.55), finish.bronze);
    } else {
      // Rough ground: sleepers that cost power to climb.
      solid.add(box(half * 2, STEP * 0.7, half * 2, 0.02).translate(x, STEP * 0.35, z), finish.painted('#3b3532', 0.9));
      for (let k = 0; k < 4; k += 1) solid.add(box(half * 1.9, 0.11, 0.26, 0.02).rotateY(((i * 7 + k * 5) % 5 - 2) * 0.012).translate(x, STEP * 0.7 + 0.04, z - half + 0.25 + k * 0.36), finish.timber);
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
  solid.add(box(0.3, 0.2, 0.7, 0.04).translate(0.92, 0.6, 0), yellow);
  for (const side of [-1, 1]) {
    // Rocker and bogie, that keep all six wheels on the ground.
    const z = side * 0.56;
    solid.add(beam([0.82, WHEEL + 0.02, z], [0.2, 0.62, z], 0.08), steel).add(beam([0.2, 0.62, z], [-0.42, 0.5, z], 0.08), steel);
    solid.add(beam([-0.42, 0.5, z], [0, WHEEL + 0.02, z], 0.07), steel).add(beam([-0.42, 0.5, z], [-0.82, WHEEL + 0.02, z], 0.07), steel);
    solid.add(rod([0.2, 0.62, side * 0.4], [0.2, 0.62, side * 0.62], 0.06, 10), finish.steel);
    solid.add(rod([1.05, 0.6, side * 0.22], [1.09, 0.6, side * 0.22], 0.07, 12), finish.painted('#f3ead2', 0));
  }
  // Mast with two cameras, an antenna and an arm.
  solid.add(rod([0.62, 0.78, 0], [0.62, 1.35, 0], 0.045, 10), finish.steel);
  solid.add(box(0.2, 0.17, 0.46, 0.03).translate(0.64, 1.42, 0), shell);
  for (const z of [-0.13, 0.13]) solid.add(rod([0.74, 1.42, z], [0.79, 1.42, z], 0.06, 12), finish.glass);
  solid.add(rod([-0.72, 0.8, 0.3], [-0.8, 1.55, 0.3], 0.014, 5), steel);
  solid.add(cable([[0.95, 0.7, -0.3], [1.15, 0.95, -0.3], [1.4, 0.7, -0.3], [1.42, 0.45, -0.3]], 0.035, 14, 6), finish.steel);
  solid.add(box(0.36, 0.24, 0.3, 0.03).translate(-0.7, 0.92, -0.18), finish.painted('#a5301e', 0.3));
  return solid.build();
}

/** Two wheels with cleats on one axle, turning around z. */
export function wheels(): BufferGeometry {
  const solid = new Solid();
  for (const side of [-1, 1]) {
    const z = side * 0.72;
    solid.add(turned([[-0.12, 0], [-0.12, WHEEL - 0.03], [-0.09, WHEEL], [0.09, WHEEL], [0.12, WHEEL - 0.03], [0.12, 0]], 18).rotateX(Math.PI / 2).translate(0, 0, z), finish.rubber);
    solid.add(rod([0, 0, z - 0.13], [0, 0, z + 0.13], 0.12, 12), finish.steel);
    for (let k = 0; k < 9; k += 1) solid.add(bar(0.05, 0.04, 0.24).translate(0, WHEEL, 0).rotateZ((k / 9) * Math.PI * 2).translate(0, 0, z), finish.rubber);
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
