import type { BufferGeometry } from 'three';
import { definePlace, ochre, red, steel, white } from '../../base/place';
import { finish, Solid } from '../../three';
import { box, cable, pipe, rod, turned } from '../../three/shapes';

/** A float with the sonar hanging in its frame, and the cable drum and recorder beside it. */
function float(): BufferGeometry {
  const solid = new Solid();
  for (const x of [-1.65, 0, 1.65]) solid.add(box(1.35, 0.95, 4.7, 0.12).translate(x, 0.12, 0), finish.painted('#3d4a50', 0.7));
  for (let i = 0; i < 16; i += 1) solid.add(box(4.9, 0.1, 0.27, 0.02).translate(0, 0.74, -2.25 + i * 0.3), finish.timber);
  for (const x of [-2.45, 2.45]) for (const z of [-1.6, 0, 1.6]) solid.add(turned([[-0.3, 0.1], [-0.24, 0.2], [0.24, 0.2], [0.3, 0.1]], 14).translate(x, 0.45, z), finish.rubber);

  // The frame, and the sonar: a torpedo with fins.
  solid.add(pipe([[-1.5, 0.8, -1.5], [-1.1, 3.5, -0.9], [-1.1, 3.5, 0.9], [-1.5, 0.8, 1.5]], 0.085, 0.3, 12), ochre);
  solid.add(pipe([[0.2, 0.8, -1.5], [-1.1, 3.3, -0.85]], 0.06), ochre).add(pipe([[0.2, 0.8, 1.5], [-1.1, 3.3, 0.85]], 0.06), ochre);
  solid.add(turned([[3.1, 0.05], [3.14, 0.16], [3.4, 0.16], [3.44, 0.05]], 14).translate(-1.1, 0, 0), steel);
  solid.add(turned([[-1.25, 0.02], [-1.15, 0.13], [-0.9, 0.21], [0.7, 0.21], [1.1, 0.1], [1.2, 0.02]], 22).rotateX(-Math.PI / 2).translate(-1.1, 1.85, 0), finish.painted('#e0a51c', 0.25));
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) solid.add(box(0.035, 0.34, 0.36, 0.01).translate(0, 0.3, 0).rotateZ(turn).translate(-1.1, 1.85, -0.92), red);
  solid.add(rod([-1.1, 2.06, 0.1], [-1.1, 3.12, 0], 0.02), finish.rubber);

  // The drum with the cable.
  for (const z of [-0.55, 0.55]) solid.add(turned([[-0.03, 0.02], [-0.03, 0.55], [0.03, 0.55], [0.03, 0.02]], 26).rotateX(Math.PI / 2).translate(1.15, 1.45, z - 0.9), red).add(box(0.12, 0.75, 0.1, 0.02).translate(1.15, 1.12, z * 1.25 - 0.9), steel);
  solid.add(rod([1.15, 1.45, -1.42], [1.15, 1.45, -0.38], 0.36, 22), finish.rubber);
  solid.add(cable([[-1.1, 3.44, 0], [-0.4, 3.0, -0.3], [0.6, 2.2, -0.7], [0.95, 1.75, -0.9]], 0.022), finish.rubber);

  // The recorder in its case, with the lid up.
  solid.add(box(0.95, 0.75, 0.7, 0.04).translate(1.35, 1.17, 1), white).add(box(0.95, 0.62, 0.06, 0.02).rotateX(-0.25).translate(1.35, 1.85, 0.62), white);
  solid.add(box(0.78, 0.46, 0.02, 0.006).rotateX(-0.25).translate(1.35, 1.85, 0.66), finish.painted('#8a4d12', 0.1));
  solid.add(turned([[0.79, 0.05], [0.85, 0.3], [0.95, 0.34], [1.05, 0.3], [1.11, 0.05]], 22).translate(-1.9, 0, 1.9), finish.painted('#c9501c', 0.3));
  return solid.build();
}

export default definePlace({ make: float });
