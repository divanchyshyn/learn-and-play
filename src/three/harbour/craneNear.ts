import type { BufferGeometry } from 'three';
import { paint } from '../look';
import { bar, beam, box, cable, pipe, rod, turned } from '../shapes';
import type { Point } from '../shapes';
import { finish, Solid } from '../solid';

/** What is seen of the harbour crane only from close by. It is put on top of `cranePortal` and `craneHouse`. */

const yellow = finish.painted(paint.safetyYellow, 0.45);
const black = finish.painted('#1b1f21', 0.4);
const white = finish.painted(paint.white, 0.45);
const { steel, darkSteel: dark } = finish;

/** A bolt that stands out from a plate at `at`, towards `to`. */
const bolt = (solid: Solid, [x, y, z]: Point, [dx, dy, dz]: Point, size = 0.032): void => {
  const wide = (along: number): number => size * (along ? 1 : 1.8);
  solid.add(bar(wide(dx), wide(dy), wide(dz)).translate(x + (dx * size) / 2, y + (dy * size) / 2, z + (dz * size) / 2), steel);
};

export function cranePortalNear(): BufferGeometry {
  const solid = new Solid();
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const at = (t: number): Point => [sx * 2.6 * (1 - t / 2), 0.9 + 5.5 * t, sz * 2.6 * (1 - t / 2)];
      // Flanges where the leg is bolted together, and gussets under the top.
      for (const t of [0.02, 0.5]) {
        const [x, y, z] = at(t);
        for (const dy of [-0.03, 0.03]) solid.add(bar(0.72, 0.045, 0.72).translate(x, y + dy, z), yellow);
        for (const a of [-0.3, 0, 0.3]) for (const b of [-0.3, 0, 0.3]) if (Math.abs(a) + Math.abs(b) > 0.25) bolt(solid, [x + a, y + 0.05, z + b], [0, 1, 0], 0.028);
      }
      const [gx, gy, gz] = at(0.93);
      solid.add(beam([gx - sx * 0.1, gy - 0.35, gz], [gx - sx * 0.75, gy + 0.25, gz], 0.05, 0.3), yellow).add(beam([gx, gy - 0.35, gz - sz * 0.1], [gx, gy + 0.25, gz - sz * 0.75], 0.3, 0.05), yellow);
      // The bogie: striped ends, axles, flanges on the wheels, a motor and a brush for the rail.
      const [x, z] = [sx * 2.6, sz * 2.6];
      for (const end of [-1, 1]) {
        for (let k = 0; k < 4; k += 1) solid.add(bar(0.014, 0.1, 0.49).translate(x + end * 0.757, 0.44 + k * 0.12, z), k % 2 ? yellow : black);
        solid.add(rod([x + end * 0.76, 0.6, z], [x + end * 0.9, 0.6, z], 0.07, 10), dark).add(rod([x + end * 0.9, 0.6, z], [x + end * 0.95, 0.6, z], 0.12, 12), finish.rubber);
        const wx = x + end * 0.45;
        for (const side of [-1, 1]) {
          solid.add(turned([[0, 0.325], [0.03, 0.325], [0.045, 0.27], [0.045, 0.19], [0.02, 0.17], [0.02, 0.09], [0.05, 0.08], [0.05, 0]], 14).rotateX(side * Math.PI / 2).translate(wx, 0.3, z + side * 0.1), steel);
          solid.add(bar(0.3, 0.34, 0.07).translate(wx, 0.42, z + side * 0.235), dark);
          solid.add(rod([wx, 0.3, z + side * 0.26], [wx, 0.3, z + side * 0.32], 0.075, 9), steel);
          for (const [dx, dy] of [[-0.11, 0.06], [0.11, 0.06], [-0.11, 0.24], [0.11, 0.24]] as const) bolt(solid, [wx + dx, 0.3 + dy, z + side * 0.27], [0, 0, side], 0.022);
        }
      }
      solid.add(rod([x - 0.24, 0.72, z + sz * 0.42], [x + 0.24, 0.72, z + sz * 0.42], 0.13, 14), finish.painted('#3c5f74', 0.5)).add(box(0.22, 0.3, 0.26, 0.03).translate(x - 0.34, 0.68, z + sz * 0.38), dark);
      for (let k = 0; k < 4; k += 1) solid.add(turned([[-0.01, 0.13], [-0.01, 0.15], [0.01, 0.15], [0.01, 0.13]], 10).rotateZ(Math.PI / 2).translate(x - 0.14 + k * 0.09, 0.72, z + sz * 0.42), finish.painted('#3c5f74', 0.5));
    }
  }
  // Plates with bolts where the braces meet the legs.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    solid.add(bar(0.5, 0.5, 0.035).translate(sx * 2.1, 2.6, sz * 2.31), yellow);
    for (const dx of [-0.17, 0.17]) for (const dy of [-0.17, 0.17]) bolt(solid, [sx * 2.1 + dx, 2.6 + dy, sz * 2.33], [0, 0, sz]);
  }
  // Hoops around the ladder, held by five straps.
  const ladder = (t: number): Point => [-2.5 + t, 0.2 + 7 * t, 0];
  const hoop = (t: number): Point[] => {
    const [x, y] = ladder(t);
    return Array.from({ length: 9 }, (_, i): Point => {
      const a = Math.PI * (i / 8);
      return [x - Math.sin(a) * 0.62, y + 0.06 * Math.sin(a), -Math.cos(a) * 0.3];
    });
  };
  const rings = [0.36, 0.48, 0.6, 0.72, 0.84, 0.96].map(hoop);
  for (const ring of rings) solid.add(cable(ring, 0.018, 8, 4), white);
  for (const i of [1, 2, 4, 6, 7]) solid.add(rod(rings[0]![i]!, rings.at(-1)![i]!, 0.013, 4), white);
  for (const t of [0.12, 0.36, 0.62]) for (const z of [-0.25, 0.25]) solid.add(rod([...ladder(t).slice(0, 2), z] as unknown as Point, [ladder(t)[0] + 0.3, ladder(t)[1], z], 0.02, 5), white);
  // A rail around the platform, a cable down one leg, and the cabinet it comes from.
  const edge = 1.66;
  for (const y of [7.2, 7.5]) solid.add(pipe([[-edge, y, 0.5], [-edge, y, edge], [edge, y, edge], [edge, y, -edge], [-edge, y, -edge], [-edge, y, -0.5]], 0.022, 0.12, 5), white);
  for (const [x, z] of [[-edge, 0.5], [-edge, edge], [0, edge], [edge, edge], [edge, 0], [edge, -edge], [0, -edge], [-edge, -edge], [-edge, -0.5]] as const) solid.add(rod([x, 6.88, z], [x, 7.5, z], 0.022, 6), white);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    bolt(solid, [Math.cos(a) * 1.25, 7.25, Math.sin(a) * 1.25], [0, 1, 0], 0.035);
  }
  solid.add(cable([[1.62, 6.4, 1.3], [1.72, 5.6, 1.72], [2.28, 3.4, 2.28], [2.62, 1.75, 2.62]], 0.03, 20, 6), finish.rubber);
  solid.add(box(0.5, 0.8, 0.3, 0.03).translate(2.45, 1.75, 2.82), finish.painted('#7d868a', 0.5)).add(box(0.4, 0.66, 0.02, 0.008).translate(2.45, 1.77, 2.975), finish.painted('#89929a', 0.4)).add(bar(0.03, 0.12, 0.03).translate(2.6, 1.76, 2.99), black);
  return solid.build();
}

export function craneHouseNear(): BufferGeometry {
  const solid = new Solid();
  // Frames between the panes of the cab, wipers, a sun visor, and grips by its door.
  for (const z of [0.92, 2.18]) for (const y of [8.62, 9.58]) solid.add(bar(1.48, 0.06, 0.06).translate(1.6, y, z), white);
  for (const x of [0.87, 2.33]) for (const y of [8.62, 9.58]) solid.add(bar(0.06, 0.06, 1.28).translate(x, y, 1.55), white);
  solid.add(bar(0.03, 0.96, 0.05).translate(2.335, 9.1, 1.55), white).add(bar(0.05, 0.96, 0.03).translate(1.6, 9.1, 2.185), white);
  solid.add(rod([2.35, 8.66, 1.3], [2.35, 9.35, 1.12], 0.012, 5), black).add(rod([2.35, 8.66, 1.8], [2.35, 9.35, 1.98], 0.012, 5), black);
  solid.add(bar(0.34, 0.025, 1.4).rotateZ(-0.25).translate(2.56, 9.6, 1.55), black);
  solid.add(pipe([[1.1, 8.3, 2.21], [1.1, 8.3, 2.3], [1.1, 9.3, 2.3], [1.1, 9.3, 2.21]], 0.016, 0.05, 6), steel);
  for (const x of [1.25, 1.95]) solid.add(box(0.2, 0.16, 0.14, 0.03).translate(x, 9.8, 2.1), dark).add(rod([x, 9.8, 2.17], [x, 9.8, 2.2], 0.065, 12), finish.painted('#fff0cf', 0));
  // Seams and rivets on the machine house, a door with a handle, and lifting eyes.
  for (const side of [-1, 1]) {
    for (const x of [-3.25, -2.85, -0.95, -0.15]) {
      solid.add(bar(0.05, 2.14, 0.016).translate(x, 9, side * 1.405), yellow);
      for (let y = 8.1; y < 10; y += 0.27) bolt(solid, [x, y, side * 1.412], [0, 0, side], 0.015);
    }
    solid.add(box(0.62, 1.6, 0.03, 0.01).translate(-0.55, 8.85, side * 1.41), finish.painted('#b97c12', 0.5)).add(rod([-0.34, 8.75, side * 1.44], [-0.34, 8.95, side * 1.44], 0.015, 6), steel);
    for (const x of [-3, -0.4]) solid.add(turned([[-0.025, 0.06], [-0.025, 0.11], [0.025, 0.11], [0.025, 0.06], [-0.025, 0.06]], 12).rotateX(Math.PI / 2).translate(x, 10.32, side * 1.1), steel);
    // A walkway with a rail along the house.
    solid.add(bar(3.3, 0.04, 0.5).translate(-1.7, 7.92, side * 1.72), dark);
    for (const y of [8.45, 8.9]) solid.add(rod([-3.3, y, side * 1.95], [-0.1, y, side * 1.95], 0.018, 6), white);
    for (const x of [-3.3, -2.23, -1.17, -0.1]) solid.add(rod([x, 7.92, side * 1.95], [x, 8.9, side * 1.95], 0.02, 6), white);
  }
  // The exhaust with its flap, the lamp on the roof, and the weight behind in plates.
  solid.add(rod([-2.6, 10.2, 0.7], [-2.6, 10.85, 0.7], 0.085, 12), dark).add(rod([-2.6, 10.85, 0.7], [-2.52, 10.93, 0.7], 0.09, 12), dark);
  solid.add(turned([[0, 0.1], [0.05, 0.1], [0.07, 0.075], [0.2, 0.07], [0.25, 0]], 14).translate(-0.6, 10.26, -0.9), finish.painted('#e0821e', 0));
  for (const y of [8.25, 8.7, 9.15]) solid.add(bar(1.13, 0.02, 2.93).translate(-3.7, y, 0), black);
  for (const z of [-0.95, 0.95]) solid.add(rod([-3.7, 7.95, z], [-3.7, 9.55, z], 0.04, 8), steel);
  return solid.build();
}
