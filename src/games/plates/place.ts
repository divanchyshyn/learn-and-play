import { ExtrudeGeometry, Shape } from 'three';
import type { BufferGeometry } from 'three';
import { definePlace, ochre, red, steel, white } from '../../base/place';
import { finish, Solid } from '../../three';
import { bar, beam, rod } from '../../three/shapes';

/** How much the plates lean against the rack. */
const LEANS = -0.24;

/** A rack that plates of steel lean on from both sides: a triangle, a round one and a square with a hole in front. */
function rack(): BufferGeometry {
  const solid = new Solid();
  const sheet = (shape: Shape, x: number, back: boolean, look: Parameters<Solid['add']>[1]) => {
    const made = new ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false, curveSegments: 20 }).rotateX(LEANS).translate(x, 0.16, 0.66);
    solid.add(back ? made.rotateY(Math.PI) : made, look);
  };
  const triangle = new Shape().moveTo(-0.72, 0).lineTo(0.72, 0).lineTo(0, 1.35).closePath();
  const round = new Shape().absarc(0, 0.66, 0.66, 0, Math.PI * 2);
  const square = new Shape().moveTo(-0.6, 0).lineTo(0.6, 0).lineTo(0.6, 1.2).lineTo(-0.6, 1.2).closePath();
  square.holes.push(new Shape().moveTo(-0.28, 0.32).lineTo(-0.28, 0.88).lineTo(0.28, 0.88).lineTo(0.28, 0.32).closePath());
  sheet(triangle, -1.15, false, red);
  sheet(round, 0.12, false, finish.steel);
  sheet(square, 1.2, false, ochre);
  for (const x of [-0.9, 0.6]) sheet(square, x, true, finish.steel);
  for (const x of [-1.8, 0, 1.8]) {
    for (const z of [-1, 1]) solid.add(beam([x, 0.05, z * 0.8], [x, 1.75, z * 0.06], 0.09), steel);
    solid.add(bar(0.1, 0.1, 1.9).translate(x, 0.05, 0), steel);
  }
  solid.add(rod([-1.85, 1.72, 0], [1.85, 1.72, 0], 0.06, 10), white);
  for (const z of [-0.78, 0.78]) solid.add(bar(3.7, 0.1, 0.1).translate(0, 0.13, z), steel);
  return solid.build();
}

export default definePlace({ make: () => rack().rotateY(0.25) });
