import type { BufferGeometry } from 'three';
import { definePlace, steel } from '../../base/place';
import { finish, Solid } from '../../three';
import { beam, box, rod, turned } from '../../three/shapes';

/** A timber catapult with a counterweight, aimed out over the water (−z). */
function catapult(): BufferGeometry {
  const solid = new Solid();
  const wood = finish.timber;
  for (const x of [-1, 1]) {
    solid.add(box(0.36, 0.36, 6.4, 0.04).translate(x, 0.35, 0), wood);
    solid.add(beam([x, 0.4, -1.9], [x * 0.75, 4.2, 0], 0.26), wood).add(beam([x, 0.4, 1.9], [x * 0.75, 4.2, 0], 0.26), wood);
    solid.add(beam([x * 0.92, 1.8, -1.2], [x * 0.92, 1.8, 1.2], 0.18), wood);
    for (const z of [-2.5, 2.5]) solid.add(rod([x * 1.18, 0.42, z], [x * 1.42, 0.42, z], 0.42, 18), steel);
  }
  for (const z of [-2.9, -1.2, 1.2, 2.9]) solid.add(box(2.3, 0.3, 0.3, 0.03).translate(0, 0.36, z), wood);
  solid.add(rod([-1, 4.2, 0], [1, 4.2, 0], 0.11, 12), finish.steel);
  // The arm, drawn back and ready.
  solid.add(beam([0, 5.1, -1.7], [0, 1.1, 5.4], 0.3, 0.26), wood);
  for (const t of [0.12, 0.24, 0.5, 0.8]) solid.add(beam([0, 5.1 - 4 * t, -1.7 + 7.1 * t], [0, 5.02 - 4 * t, -1.56 + 7.1 * t], 0.36, 0.32), steel);
  solid.add(box(1.25, 1.2, 1.1, 0.05).translate(0, 4.05, -1.85), finish.painted('#5a605f', 0.8));
  solid.add(turned([[0, 0], [0.05, 0.3], [0.3, 0.46], [0.3, 0.4], [0.1, 0.24], [0.08, 0]], 20).translate(0, 1.15, 5.3), steel);
  solid.add(turned([[-0.3, 0], [-0.22, 0.2], [0, 0.3], [0.22, 0.2], [0.3, 0]], 16).translate(0, 1.52, 5.3), finish.painted('#8b8d88', 0.6));
  return solid.build();
}

export default definePlace({ make: () => catapult().scale(1.15, 1.15, 1.15) });
