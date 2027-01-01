import type { BufferGeometry } from 'three';
import { definePlace, white } from '../../base/place';
import { finish, Solid } from '../../three';
import { bar, box, lattice, rod } from '../../three/shapes';

/** An unfinished truss bridge out to a pillar in the channel. The last piece is missing. */
function bridge(): BufferGeometry {
  const solid = new Solid();
  const concrete = finish.painted('#8f8a80', 0.9);
  const green = finish.painted('#3f6a60', 0.6);
  solid.add(box(3.4, 7, 5.4, 0.1).translate(-20.5, -3.3, 0), concrete);
  solid.add(box(4, 0.6, 6, 0.06).translate(-20.5, -0.1, 0), concrete);
  const span = (from: number, to: number, bays: number) => {
    for (const z of [-2, 2]) {
      solid.add(lattice([from, 1.35, z], [to, 1.35, z], 0.3, 2.1, bays, 0.14), green);
      solid.add(rod([from, 2.75, z], [to, 2.75, z], 0.03, 6), white);
    }
    for (let x = Math.min(from, to); x < Math.max(from, to) - 0.2; x += 0.42) solid.add(bar(0.36, 0.09, 3.8).translate(x + 0.2, 0.35, 0), finish.timber);
  };
  span(0.6, -11, 6);
  span(-15.4, -22, 4);
  return solid.build();
}

export default definePlace({ make: bridge });
