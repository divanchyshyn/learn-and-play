import type { BufferGeometry } from 'three';
import { definePlace, ochre, red, steel, white } from '../../base/place';
import { finish, Solid } from '../../three';
import { beam, box, cable, rod } from '../../three/shapes';

/** A yard-sized board of squares on the ground, with a steel ladder and a hose laid across it. */
function snakesAndLadders(): BufferGeometry {
  const solid = new Solid();
  const tile = 1.15;
  const middle = (i: number): number => (i - 2.5) * tile;
  solid.add(box(7.4, 0.14, 7.4, 0.03).translate(0, 0.07, 0), steel);
  for (let i = 0; i < 36; i += 1) solid.add(box(tile - 0.06, 0.12, tile - 0.06, 0.02).translate(middle(i % 6), 0.18, middle(Math.floor(i / 6))), (i + Math.floor(i / 6)) % 2 ? ochre : white);
  for (const x of [-0.28, 0.28]) solid.add(beam([middle(1) + x, 0.34, middle(4)], [middle(2) + x, 0.34, middle(1)], 0.08, 0.1), finish.steel);
  for (let t = 0.06; t < 1; t += 0.12) solid.add(rod([middle(1) + tile * t - 0.28, 0.36, middle(4) - tile * 3 * t], [middle(1) + tile * t + 0.28, 0.36, middle(4) - tile * 3 * t], 0.03, 6), finish.steel);
  solid.add(cable([[middle(4), 0.36, middle(0)], [middle(3), 0.36, middle(1)], [middle(5), 0.36, middle(2)], [middle(3), 0.36, middle(3)], [middle(4), 0.36, middle(5)]], 0.13, 70, 10), red);
  return solid.build();
}

export default definePlace({ make: snakesAndLadders });
