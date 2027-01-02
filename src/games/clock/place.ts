import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { definePlace, steel, white } from '../../base/place';
import { finish, placed, Solid } from '../../three';
import { bar, box, rod, turned } from '../../three/shapes';

/** A small ferry quay in the sea: concrete on piles, a clock on a post and the ramp for the ferry. */
function quay(): BufferGeometry {
  const ground = new Solid();
  ground.add(box(3.6, 0.5, 3.6, 0.08).translate(0, 0.9, 0), finish.painted('#8a8f90', 0.7));
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) ground.add(rod([x, -1, z], [x, 0.7, z], 0.18, 8), finish.timber);
  // The ramp down to the water, and the posts that guide the ferry in.
  ground.add(box(1.8, 0.12, 1.6, 0.03).rotateX(0.24).translate(0.6, 0.94, -2.4), steel);
  for (const x of [-0.5, 1.7]) ground.add(rod([x, -1, -3], [x, 1.9, -3], 0.14, 10), finish.painted('#c08a2c', 0.5));
  for (let x = -1.7; x <= 1.7; x += 0.85) ground.add(bar(0.07, 0.8, 0.07).translate(x, 1.5, 1.7), steel);
  ground.add(bar(3.5, 0.07, 0.07).translate(0, 1.9, 1.7), steel);

  // The clock stands high, so that it is seen over its sign.
  const HIGH = 5;
  const clock = new Solid();
  clock.add(turned([[0, 0.22], [0.2, 0.13], [4.2, 0.09]], 12), finish.painted('#22343a', 0.5));
  clock.add(turned([[-0.14, 0], [-0.14, 0.9], [0.1, 0.9], [0.1, 0]], 32).rotateX(Math.PI / 2).translate(0, HIGH, 0), finish.painted('#22343a', 0.5));
  clock.add(turned([[0, 0.8], [0.02, 0]], 32).rotateX(Math.PI / 2).translate(0, HIGH, 0.11), white);
  for (let i = 0; i < 12; i += 1) {
    const turn = (i * Math.PI) / 6;
    clock.add(bar(0.05, i % 3 ? 0.1 : 0.18, 0.02).translate(0, 0.66, 0).rotateZ(-turn).translate(0, HIGH, 0.14), finish.rubber);
  }
  // Twenty past eight, as clocks in shop windows.
  clock.add(bar(0.09, 0.44, 0.02).translate(0, 0.18, 0).rotateZ(1.4).translate(0, HIGH, 0.16), finish.rubber);
  clock.add(bar(0.06, 0.66, 0.02).translate(0, 0.28, 0).rotateZ(-2.1).translate(0, HIGH, 0.18), finish.rubber);
  return mergeGeometries([ground.build(), placed(clock.build(), [-0.9, 1.15, 0.6], 20)]);
}

export default definePlace({ make: quay });
