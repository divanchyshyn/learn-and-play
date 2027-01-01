import type { BufferGeometry } from 'three';
import { bar, rod, turned } from '../three/shapes';
import { finish, Solid } from '../three/solid';
import type { Wagon } from './contract';

const green = finish.painted('#3d5a4e', 0.8);

/** What is seen of a wagon on the slip from close by: flanges, wheels with axle boxes, welds, bolts and hooks. Its frame is in `cradle`. */
export function wagonFittings({ side, from, to, wheels, across, slope = 0 }: Wagon): BufferGeometry {
  const solid = new Solid();
  const ground = (x: number): number => x * Math.tan(slope);
  const long = to - from;
  for (const end of [-1, 1]) {
    const z = end * side;
    const along = (piece: BufferGeometry) => piece.rotateZ(slope).translate((from + to) / 2, ground((from + to) / 2), z);
    for (const y of [-0.8, -0.445]) solid.add(along(bar(long / Math.cos(slope), 0.03, 0.4).translate(0, y, 0)), green);
    for (const x of wheels) {
      const y = ground(x) - 0.92;
      for (const face of [-1, 1]) {
        solid.add(turned([[0, 0.24], [0.025, 0.24], [0.035, 0.2], [0.035, 0.15], [0.015, 0.13], [0.015, 0.07], [0.04, 0.06], [0.04, 0]], 14).rotateX((face * Math.PI) / 2).translate(x, y, z + face * 0.085), finish.steel);
        solid.add(bar(0.2, 0.3, 0.05).translate(x, y + 0.11, z + face * 0.175), finish.darkSteel);
        solid.add(rod([x, y, z + face * 0.19], [x, y, z + face * 0.235], 0.05, 10), finish.steel);
        for (const dx of [-0.065, 0.065]) solid.add(bar(0.03, 0.03, 0.02).translate(x + dx, y + 0.2, z + face * 0.208), finish.steel);
      }
    }
    for (const x of across) {
      const y = ground(x) - 0.62;
      // Stiffeners on both sides of the beam, under each cross beam, and a plate with four bolts.
      for (const dx of [-0.2, 0.2]) for (const face of [-1, 1]) solid.add(bar(0.025, 0.32, 0.05).translate(x + dx, y, z + face * 0.172), green);
      solid.add(bar(0.5, 0.02, 0.36).translate(x, y + 0.2, z), green);
      for (const dx of [-0.19, 0.19]) for (const dz of [-0.13, 0.13]) solid.add(bar(0.042, 0.03, 0.042).translate(x + dx, y + 0.225, z + dz), finish.steel);
    }
    for (const [x, out] of [[from, -1], [to, 1]] as const) {
      const y = ground(x) - 0.62;
      solid.add(bar(0.03, 0.42, 0.42).translate(x + out * 0.015, y, z), green).add(rod([x, y, z], [x + out * 0.12, y, z], 0.07, 10), finish.darkSteel).add(rod([x + out * 0.12, y, z], [x + out * 0.17, y, z], 0.12, 14), finish.rubber);
      for (const dy of [-0.15, 0.15]) for (const dz of [-0.15, 0.15]) solid.add(bar(0.03, 0.04, 0.04).translate(x + out * 0.04, y + dy, z + dz), finish.steel);
    }
  }
  return solid.build();
}
