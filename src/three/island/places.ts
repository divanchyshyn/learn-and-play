import { createRng } from '../../maths';
import { QUAY } from '../harbour/places';
import { tilingNoise } from '../textures';
import type { Site } from '../shore/sites';

/** What stands on the island where the harbour is, besides the yard: the quarter behind it, and the hill with trees. Only numbers. */

const building = (kind: Site['kind'], x: number, z: number, wide: number, deep: number, high: number, colour: string, roof: string, gable: boolean, seed: number): Site =>
  ({ kind, x, z, y: QUAY, foot: QUAY, turn: 0, wide, deep, high, gable, colour, roof, open: true, seed });

/** The harbour office, the café, the fish hall and the net loft. Their fronts are towards the sea in the south, and they have windows to the square too. */
export const QUARTER: readonly Site[] = [
  building('wharf', 26, 75.5, 13, 9.5, 8.2, '#8d4a35', '#33383a', false, 0.8),
  building('house', 42.5, 75.5, 12, 8, 3.4, '#dcdad0', '#6a3a2c', false, 0.2),
  building('wharf', 58, 75.5, 9, 11, 7.6, '#8e2f22', '#33363a', true, 0.7),
  building('wharf', 69, 75.5, 9, 11, 7.6, '#c08a35', '#3c3a38', true, 0.3),
  building('wharf', 80, 75.5, 9, 11, 7.6, '#4f6b73', '#33363a', true, 0.9),
];
/** The clock tower at the corner of the harbour office. */
export const TOWER = { x: 17, z: 75.5, half: 2.4, high: 19, top: 25 } as const;
export const GREENHOUSE = { x: 77, z: 54, wide: 8, deep: 15, high: 5.4 } as const;
/** Birches in the park and along the quay: where, and how tall. */
export const BIRCHES: readonly (readonly [x: number, z: number, tall: number])[] = [
  [25, 48.5, 7.5], [34, 50.5, 6.4], [50, 49, 7.8], [59, 51, 6.8], [26, 63.5, 6.6], [35.5, 61, 7.6], [48.5, 62.5, 6.2], [58.5, 63.5, 7.4], [67, 47, 6], [67.5, 62, 6.8],
];
/** The pontoons with small boats, south of the quay. Seen from above, with the masts below `top`. */
export const MARINA = { x: [29.5, 50.5], z: [89, 120], middle: 40, end: 117, top: 14.5 } as const;
/** A fishing boat at the north quay. */
export const TRAWLER = { x: 79, z: -23.8, scale: 2, long: 15, wide: 6.4, top: 9 } as const;

/** The hill at the east end: three round knolls that grow together. A boat is stopped by the circles. */
export const KNOLLS = [{ x: 105, z: 22, radius: 18 }, { x: 109, z: 47, radius: 22 }, { x: 104, z: 71, radius: 18 }] as const;
export const KNOLL_AREA = { x: [84, 134], z: [0, 92] } as const;
let rough: Float32Array | null = null;
/** The height of the hill here, below 0 where there is sea. */
export function knollAt(x: number, z: number): number {
  if (x < KNOLL_AREA.x[0] || x > KNOLL_AREA.x[1] || z < KNOLL_AREA.z[0] || z > KNOLL_AREA.z[1]) return -3;
  const field = KNOLLS.reduce((sum, one) => sum + Math.max(0, 1 - ((x - one.x) ** 2 + (z - one.z) ** 2) / one.radius ** 2) ** 1.5, 0);
  if (field === 0) return -3;
  rough ??= tilingNoise(64, 5, 4, 'knoll', true);
  const bump = rough[(Math.floor(z * 1.1) & 63) * 64 + (Math.floor(x * 1.1) & 63)]! - 0.5;
  // It begins behind the edge of the quay.
  const behind = Math.min(1, Math.max(0, (x - 88) / 9));
  return -3 + field ** 0.55 * (4.6 + 9.5 * behind) + bump * Math.min(1, field * 4) * 2.4;
}
/** Two cabins and a pilot's house on the hill, with the way they face: out over the fjord. */
export const CABINS: readonly Site[] = ([[106, 25, 8.5, 6.5, 3, '#84291d', 2.4, 0.15], [113, 44, 10, 7, 3.2, '#dcdad0', 1.4, 0.6], [104, 69, 8, 6.5, 3, '#6b4526', 0.7, 0.35]] as const).map(([x, z, wide, deep, high, colour, turn, seed]) => {
  const ground = [[0, 0], [4, 3], [-4, 3], [4, -3], [-4, -3]].map(([dx, dz]) => knollAt(x + dx!, z + dz!));
  const foot = Math.min(...ground);
  return { kind: 'house', x, z, y: (foot + Math.max(...ground)) / 2 + 0.2, foot, turn, wide, deep, high, gable: false, colour, roof: '#3a3c3a', open: true, seed };
});
/** The flag on the highest point. */
export const FLAG = { x: 109, z: 35, high: 11 } as const;

/** Trees on the hill, clear of the cabins and the flag. */
export const FIRS: readonly { x: number; z: number; y: number; tall: number; birch: boolean }[] = (() => {
  const rng = createRng('knoll trees');
  const all: { x: number; z: number; y: number; tall: number; birch: boolean }[] = [];
  for (let tries = 0; tries < 900 && all.length < 38; tries += 1) {
    const [x, z] = [88 + rng.next() * 42, 4 + rng.next() * 84];
    const y = knollAt(x, z);
    if (y < 3 || x < 93 || Math.hypot(x - FLAG.x, z - FLAG.z) < 5) continue;
    if (CABINS.some((cabin) => Math.hypot(x - cabin.x, z - cabin.z) < 8) || all.some((tree) => Math.hypot(x - tree.x, z - tree.z) < 3.2)) continue;
    all.push({ x, z, y, tall: 5 + rng.next() * 5, birch: rng.chance(0.25) });
  }
  return all;
})();
