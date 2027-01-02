import type { BufferGeometry } from 'three';
import { definePlace, red, steel, white } from '../../base/place';
import { finish, Solid } from '../../three';
import { box, cable, panel, rod, turned } from '../../three/shapes';

/** The end of a breakwater with its signal mast and a line of flags run up to the yard. The water is at y = 0. */
function signalMast(): BufferGeometry {
  const solid = new Solid();
  const concrete = finish.painted('#8b8d88', 0.9);
  const stone = finish.painted('#5f6463', 0.9);
  solid.add(box(3.6, 2.4, 3.4, 0.12), concrete);
  // It goes on inwards, under the sign, which would else be out of the picture.
  solid.add(box(3, 2.4, 2.2, 0.12).translate(2.8, 0, 0.7), concrete);
  for (let i = 0; i < 16; i += 1) {
    const turn = (i / 16) * Math.PI * 2;
    solid.add(box(0.9, 0.6, 0.8, 0.22).rotateY(i * 1.7).rotateZ((i % 3) * 0.3 - 0.3).translate(Math.cos(turn) * 2.1, -0.05 + (i % 2) * 0.22, Math.sin(turn) * 2), stone);
  }
  solid.add(turned([[0, 0.4], [0.3, 0.4], [0.3, 0.22], [0.45, 0.18]], 14).translate(0, 1.2, 0), steel);
  solid.add(rod([0, 1.2, 0], [0, 5, 0], 0.16, 12), white).add(rod([0, 5, 0], [0, 7.2, 0], 0.13, 12), red).add(rod([0, 7.2, 0], [0, 8.8, 0], 0.09, 10), white);
  solid.add(turned([[0, 0.18], [0.12, 0.16], [0.24, 0]], 12).translate(0, 8.8, 0), finish.bronze);
  solid.add(rod([-1.5, 7.3, 0], [1.5, 7.3, 0], 0.07), white);
  solid.add(cable([[-1.4, 7.3, 0], [-1.7, 4, 0.4], [-1.5, 1.25, 1.3]], 0.025), finish.rope);
  solid.add(cable([[1.4, 7.3, 0], [1.7, 4, 0.4], [1.5, 1.25, 1.3]], 0.025), finish.rope);
  ['#a8281b', '#1c4d7d', '#e0a11f', '#1d6249'].forEach((colour, i) => {
    const y = 6.6 - i * 1.1;
    const x = -1.45 - Math.sin(((6.9 - y) / 6) * Math.PI) * 0.28;
    const z = ((7.3 - y) / 6) * 1.1;
    solid.add(panel([[x, y, z], [x + 0.95, y - 0.06, z + 0.05], [x + 0.95, y - 0.76, z + 0.05], [x, y - 0.72, z]], 0.035), finish.painted(colour, 0.15));
  });
  return solid.build();
}

export default definePlace({ make: () => signalMast(), sign: [3, 1.2, 1.2] });
