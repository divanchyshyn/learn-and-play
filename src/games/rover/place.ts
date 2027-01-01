import type { BufferGeometry } from 'three';
import { definePlace, steel, white } from '../../base/place';
import { finish, Solid } from '../../three';
import { box, pipe, rod, skin, turned } from '../../three/shapes';

/** A six-wheeled rover on a square of sand. */
function rover(): BufferGeometry {
  const solid = new Solid();
  const sand = finish.painted('#a5603a', 0.3);
  solid.add(skin((u, v, out) => {
    const hills = Math.sin(u * 9 + v * 4) * Math.sin(v * 8) * 0.16 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
    out.set(u * 5.8 - 2.9, 0.28 + hills, 2.9 - v * 5.8);
  }, 28, 28), sand);
  for (const side of [-3, 3]) solid.add(box(6.2, 0.42, 0.2, 0.03).translate(0, 0.21, side), finish.timber).add(box(0.2, 0.42, 6, 0.03).translate(side, 0.21, 0), finish.timber);
  for (const [x, z, r] of [[-2, -1.8, 0.4], [2.1, 1.7, 0.32], [1.9, -2, 0.25]] as const) solid.add(turned([[-r * 0.4, r], [r * 0.3, r * 0.85], [r * 0.7, r * 0.3], [r * 0.7, 0]], 7).translate(x, 0.32, z), finish.painted('#7c4a32', 0.6));
  for (const z of [-0.85, 0.85]) {
    for (const x of [-1.05, 0, 1.05]) {
      solid.add(rod([x, 0.62, z - 0.16], [x, 0.62, z + 0.16], 0.34, 18), finish.rubber).add(rod([x, 0.62, z - 0.18], [x, 0.62, z + 0.18], 0.18, 12), finish.steel);
    }
    solid.add(pipe([[-1.05, 0.62, z * 0.75], [-0.5, 1.15, z * 0.75], [0.4, 1.15, z * 0.75], [1.05, 0.62, z * 0.75]], 0.05, 0.2), steel);
  }
  solid.add(box(1.9, 0.4, 1.05, 0.05).translate(0, 1.32, 0), white);
  solid.add(box(1.3, 0.05, 1.9, 0.01).rotateX(0.12).translate(-0.4, 1.68, 0), finish.painted('#22314f', 0.1));
  solid.add(rod([0.7, 1.5, 0], [0.7, 2.4, 0], 0.045), white).add(box(0.24, 0.2, 0.5, 0.03).translate(0.72, 2.46, 0), white);
  solid.add(turned([[0, 0.03], [0.06, 0.24], [0.14, 0.36], [0.12, 0.36], [0.04, 0.22], [0.02, 0]], 18).rotateX(-0.6).translate(-0.7, 1.85, 0.2), white);
  return solid.build();
}

export default definePlace({ make: rover });
