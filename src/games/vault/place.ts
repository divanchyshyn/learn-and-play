import type { BufferGeometry } from 'three';
import { definePlace, steel } from '../../base/place';
import { finish, Solid } from '../../three';
import { box, rod, turned } from '../../three/shapes';

/** A strong room of steel and concrete with a round door. The door faces +z. */
function vault(): BufferGeometry {
  const solid = new Solid();
  const wall = finish.painted('#7b7f80', 0.7);
  solid.add(box(4.6, 4, 3.6, 0.12).translate(0, 2, 0), wall);
  solid.add(box(5, 0.35, 4, 0.06).translate(0, 4.1, 0), wall);
  const z = 1.8;
  solid.add(turned([[0, 1.72], [0.16, 1.72], [0.22, 1.62], [0.22, 1.4], [0, 1.4]], 36).rotateX(Math.PI / 2).translate(0, 2, z), steel);
  solid.add(turned([[0, 1.4], [0.24, 1.36], [0.3, 1.2], [0.3, 0.5], [0.38, 0.45], [0.38, 0]], 36).rotateX(Math.PI / 2).translate(0, 2, z), finish.steel);
  for (let i = 0; i < 12; i += 1) {
    const turn = (i * Math.PI) / 6;
    solid.add(turned([[0, 0.09], [0.1, 0.09], [0.12, 0]], 10).rotateX(Math.PI / 2).translate(Math.cos(turn) * 1.02, 2 + Math.sin(turn) * 1.02, z + 0.29), finish.bronze);
  }
  for (let i = 0; i < 3; i += 1) {
    const turn = 0.4 + (i * Math.PI) / 3;
    const [x, y] = [Math.cos(turn) * 0.62, Math.sin(turn) * 0.62];
    solid.add(rod([-x, 2 - y, z + 0.6], [x, 2 + y, z + 0.6], 0.045), finish.bronze);
  }
  solid.add(rod([0, 2, z + 0.3], [0, 2, z + 0.68], 0.12, 14), finish.bronze);
  for (const y of [1.1, 2.9]) solid.add(rod([-1.75, y - 0.3, z + 0.18], [-1.75, y + 0.3, z + 0.18], 0.14, 12), steel);
  return solid.build();
}

export default definePlace({ make: () => vault().rotateY(-0.5) });
