import type { BufferGeometry } from 'three';
import { finish, Solid } from '../three';
import type { Point } from '../three';
import { bar, rod, turned } from '../three/shapes';

/** What is in orbit around the Earth, in metres. y is up, away from it. */

const white = finish.painted('#dfe0dc', 0.1);
const grey = finish.painted('#8d9498', 0.15);
const gold = { ...finish.bronze, roughness: 0.38 };
const cells = { colour: '#15224a', roughness: 0.22, metalness: 0.5, wear: 0 };
const amber = { colour: '#7a4a1e', roughness: 0.3, metalness: 0.5, wear: 0 };

/** A wing of solar cells in a frame, flat, with its middle here: `long` along x, and `wide` along z. */
function wing(solid: Solid, [x, y, z]: Point, long: number, wide: number, rows: number, colour = cells): void {
  solid.add(bar(long, 0.08, wide).translate(x, y, z), colour);
  for (let i = 0; i <= rows; i += 1) solid.add(bar(0.09, 0.14, wide).translate(x - long / 2 + (long * i) / rows, y, z), grey);
  for (const aside of [-0.5, 0, 0.5]) solid.add(bar(long, 0.14, 0.09).translate(x, y, z + aside * wide), grey);
}

/** The International Space Station: a long girder with eight wings, and the rooms across the middle of it. */
export function station(): BufferGeometry {
  const solid = new Solid();
  // The girder.
  for (const [y, z] of [[1.6, -1.6], [1.6, 1.6], [-1.6, 0]] as const) solid.add(rod([-50, y, z], [50, y, z], 0.28, 6), grey);
  for (let x = -50; x < 50; x += 5) solid.add(rod([x, 1.6, -1.6], [x + 5, -1.6, 0], 0.15, 5), grey).add(rod([x, -1.6, 0], [x + 5, 1.6, 1.6], 0.15, 5), grey).add(rod([x, 1.6, 1.6], [x + 5, 1.6, -1.6], 0.15, 5), grey);
  for (const x of [-47, -31, 31, 47]) {
    solid.add(rod([x, 0, -4], [x, 0, 4], 0.9, 10), white);
    for (const side of [-1, 1]) {
      const from = new Solid();
      wing(from, [0, 0, 0], 33, 5, 14, amber);
      wing(from, [0, 0, 6], 33, 5, 14, amber);
      solid.join(from.build().translate(0, 0, -3).rotateY(Math.PI / 2).translate(x, 0, side * 21));
    }
  }
  // The rooms, one after another along z.
  const room = (from: Point, to: Point, radius: number, colour = white): void => {
    solid.add(rod(from, to, radius, 20), colour);
    for (const end of [from, to]) solid.add(rod([end[0], end[1], end[2] - 0.25], [end[0], end[1], end[2] + 0.25], radius * 1.06, 20), grey);
  };
  room([0, -4.4, -18], [0, -4.4, -9], 2.1);
  room([0, -4.4, -8.4], [0, -4.4, 1], 2.3);
  room([0, -4.4, 1.6], [0, -4.4, 10], 2.1);
  room([0, -4.4, 10.6], [0, -4.4, 20], 1.9, gold);
  room([0, -4.4, 20.6], [0, -4.4, 31], 2.1);
  solid.add(rod([-11, -4.4, -13], [9, -4.4, -13], 2.1, 20), white).add(rod([0, -4.4, -2], [0, -10, -2], 1.6, 16), white).add(rod([0, -2, -2], [0, 0, -2], 1, 10), grey);
  // The window that looks down at the Earth, and a capsule that is docked there.
  solid.add(turned([[-11.6, 0], [-11.4, 0.8], [-10, 1.5]], 8).translate(0, 0, -2), finish.glass);
  solid.add(turned([[-2.4, 0], [-2.2, 1], [0, 1.9], [0.3, 1.9]], 18).rotateX(Math.PI / 2).translate(0, -4.4, -18.6), finish.darkSteel);
  // White plates that give off heat, and the small wings of the Russian rooms.
  for (const x of [-9, -5.6, 5.6, 9]) solid.add(bar(3, 0.1, 19).rotateX(0.5).translate(x, -3.5, 13), white);
  for (const side of [-1, 1]) wing(solid, [side * 9.5, -4.4, 27], 13, 3.4, 6);
  return solid.build();
}

/** A satellite with a golden body, a dish that points at the Earth, and two long wings. */
export function satellite(): BufferGeometry {
  const solid = new Solid().add(bar(2.4, 3.2, 2.4), gold).add(bar(2.5, 0.25, 2.5).translate(0, 1.6, 0), white).add(bar(2.5, 0.25, 2.5).translate(0, -1.6, 0), white);
  for (const side of [-1, 1]) {
    solid.add(rod([side * 1.2, 0, 0], [side * 2.6, 0, 0], 0.1, 8), grey);
    wing(solid, [side * 6.6, 0, 0], 8, 2.6, 5);
  }
  solid.add(turned([[-3.3, 1.5], [-2.75, 0.85], [-2.55, 0]], 24), white).add(turned([[-2.5, 0], [-2.7, 0.85], [-3.25, 1.48]], 24), grey).add(rod([0, -2.4, 0], [0, -3.7, 0], 0.07, 6), grey).add(rod([0.7, 1.6, 0.7], [0.7, 3.4, 0.7], 0.05, 6), grey);
  return solid.build();
}

/** One of many that are sent up together: a flat body with one wing. */
export function flatSatellite(): BufferGeometry {
  const solid = new Solid().add(bar(2.8, 0.25, 1.5), white).add(rod([0, 0, 0.7], [0, 0.3, 1.2], 0.08, 6), grey);
  wing(solid, [0, 0.3, 5.4], 2.8, 8.2, 2);
  return solid.build();
}
