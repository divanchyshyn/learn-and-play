import type { Lamp } from '../harbour/Lamps';
import { landAt } from '../harbour/land';
import { shore } from '../harbour/places';
import { bar, rod, skin } from '../shapes';
import type { Point } from '../shapes';
import { finish } from '../solid';
import type { Solid } from '../solid';
import { inland, TOWN, VILLAGE, WHARF } from './sites';

/** What lies along the water in the town and the village: quays, jetties and lamps. */

const concrete = { ...finish.painted('#8d8a82', 0.3), roughness: 0.9 };
const post = finish.painted('#2c3336', 0.3);

/** The top of the town quay above the sea. */
const TOP = 2.2;
const QUAYSIDE = { from: WHARF.from - 0.06, to: WHARF.to + 0.1, out: -7, back: 9 } as const;

/** Lamp posts at even distances, this far from the shore. */
function lampsAlong(solid: Solid, into: Lamp[], { from, to }: { from: number; to: number }, metres: number, apart: number, least: number): void {
  for (let angle = from; angle < to; angle += apart / (shore(angle) + metres)) {
    const { x, z } = inland(angle, metres);
    const y = Math.max(least, landAt(x, z));
    solid.add(rod([x, y - 1, z], [x, y + 5, z], 0.09, 4), post);
    into.push({ at: [x, y + 5, z], colour: '#ffbf78' });
  }
}

export function streetLamps(solid: Solid): readonly Lamp[] {
  const lamps: Lamp[] = [];
  const { from, to, out, back } = QUAYSIDE;
  // The quay follows the shore: a wall in the sea and a level top.
  solid.add(skin((u, v, at) => {
    const [metres, y] = ([[out, -3], [out, TOP], [out, TOP], [back, TOP + 0.2]] as const)[Math.round(v * 3)]!;
    const { x, z } = inland(to - (to - from) * u, metres);
    at.set(x, y, z);
  }, 40, 3), concrete);
  lampsAlong(solid, lamps, QUAYSIDE, out + 1, 17, TOP);
  // Streets between the rows of houses.
  for (const [metres, apart] of [[21, 27], [49, 34], [78, 44]] as const) lampsAlong(solid, lamps, TOWN, metres, apart, 1);
  lampsAlong(solid, lamps, VILLAGE, 9, 24, 1.6);
  // Jetties in the village, with a lamp at the end.
  for (const angle of [0.24, 0.52, 0.8].map((share) => VILLAGE.from + (VILLAGE.to - VILLAGE.from) * share)) {
    const [a, b] = [inland(angle, 6), inland(angle, -27)];
    solid.add(bar(2.6, 0.3, Math.hypot(b.x - a.x, b.z - a.z)).rotateY(Math.atan2(b.x - a.x, b.z - a.z)).translate((a.x + b.x) / 2, 1.5, (a.z + b.z) / 2), finish.timber);
    for (let t = 0.2; t <= 1; t += 0.2) {
      const [x, z] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
      solid.add(rod([x, -5, z], [x, 2, z], 0.18, 5), finish.timber);
    }
    const end: Point = [b.x, 5.6, b.z];
    solid.add(rod([b.x, 1.5, b.z], end, 0.07, 4), post);
    lamps.push({ at: end, colour: '#ffbf78' });
  }
  return lamps;
}
