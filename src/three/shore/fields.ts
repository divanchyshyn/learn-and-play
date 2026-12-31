import { createRng } from '../../maths';
import { drawnAt } from '../harbour/land';
import { bar, rod, skin } from '../shapes';
import { finish } from '../solid';
import type { Solid } from '../solid';
import { FARMS, inland } from './sites';

const grass = { ...finish.painted('#66753a', 0.5), roughness: 1 };
const stubble = { ...finish.painted('#a28b4c', 0.5), roughness: 1 };
const wool = { ...finish.painted('#cfc9ba', 0.2), roughness: 1 };
const face = { ...finish.painted('#2b2724', 0.1), roughness: 1 };

/** Fields around the farms, with a fence towards the sea, and sheep on the green ones. */
export function fields(solid: Solid): void {
  const rng = createRng('sheep');
  FARMS.forEach(({ field: { from, to, near, far } }, which) => {
    const middle = from + (to - from) * 0.55;
    for (const [a, b, colour] of [[from, middle - 0.002, grass], [middle + 0.002, to, stubble]] as const) {
      solid.add(skin((u, v, out) => {
        const [angle, metres] = [b - (b - a) * u, near + (far - near) * v];
        const { x, z } = inland(angle, metres);
        // Its edges go into the ground.
        const edge = u === 0 || u === 1 || v === 0 || v === 1;
        out.set(x, drawnAt(angle, metres) + (edge ? -0.6 : 0.35), z);
      }, 10, 12), colour);
      for (let i = 0; i <= 8; i += 1) {
        const angle = a + ((b - a) * i) / 8;
        const { x, z } = inland(angle, near + 1);
        const y = drawnAt(angle, near + 1);
        solid.add(rod([x, y - 0.5, z], [x, y + 1.5, z], 0.1, 4), finish.timber);
      }
    }
    for (let i = 0; i < 9 + which * 2; i += 1) {
      const [angle, metres, turn] = [from + (middle - from) * (0.12 + 0.76 * rng.next()), near + 5 + (far - near - 10) * rng.next(), rng.next() * 7];
      const { x, z } = inland(angle, metres);
      const y = drawnAt(angle, metres) + 0.35;
      const put = (piece: ReturnType<typeof bar>) => piece.rotateY(turn).translate(x, y, z);
      solid.add(put(bar(0.62, 0.66, 1.15).translate(0, 0.72, 0)), wool).add(put(bar(0.26, 0.3, 0.42).translate(0, 0.86, 0.72)), face);
      for (const [dx, dz] of [[-0.2, -0.4], [0.2, -0.4], [-0.2, 0.4], [0.2, 0.4]] as const) solid.add(put(bar(0.09, 0.44, 0.09).translate(dx, 0.2, dz)), face);
    }
  });
}
