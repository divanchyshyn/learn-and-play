import { createRng } from '../../maths';
import { drawnAt } from '../harbour/land';
import { tilingNoise } from '../textures';
import { onLift, runPoint } from './slope';
import { byWater, FARMS, inland, reach, sites } from './sites';

export interface Tree {
  x: number;
  y: number;
  z: number;
  tall: number;
  /** A larch in autumn, and not a spruce. */
  yellow: boolean;
  /** From 0 to 1, for its shade. */
  shade: number;
}

/** The forest is drawn in so many parts around the fjord, so that only those in the picture cost anything. */
export const PARTS = 8;
const EACH = 330;
/** Above this there is only rock and snow. */
const TREE_LINE = 62;

/** Trees on the slopes, close together in some places and few in others, and none where something is built. */
export function forest(): Tree[][] {
  const rng = createRng('forest');
  const thick = tilingNoise(64, 9, 3, 'groves');
  const built = sites();
  const clearing = Array.from({ length: 25 }, (_, i) => [runPoint(0, i / 24), runPoint(1, i / 24), onLift(i / 24)]).flat();
  return Array.from({ length: PARTS }, (_, part) => {
    const trees: Tree[] = [];
    for (let tries = 0; tries < EACH * 12 && trees.length < EACH; tries += 1) {
      const angle = ((part + rng.next()) / PARTS) * Math.PI * 2;
      // Most of them near the sea, where they are seen well.
      const metres = 15 + 190 * rng.next() ** 1.7;
      const grove = thick[(Math.floor(metres / 7) % 64) * 64 + (Math.floor(angle * 45) % 64)]!;
      if (grove < 0.46 + 0.22 * rng.next()) continue;
      const y = drawnAt(angle, metres);
      if (y < 3 || y > TREE_LINE - rng.next() * 18) continue;
      const { x, z } = inland(angle, metres);
      if (byWater(x, z, 45, 16)) continue;
      if (FARMS.some(({ field }) => angle > field.from - 0.01 && angle < field.to + 0.01 && metres < field.far + 4)) continue;
      if (metres > 100 && clearing.some((point) => Math.hypot(point[0] - x, point[2] - z) < 12)) continue;
      if (built.some((site) => Math.hypot(site.x - x, site.z - z) < reach(site) + 2)) continue;
      trees.push({ x, y, z, tall: (6 + rng.next() * 7) * (1 - (y / TREE_LINE) * 0.35), yellow: rng.chance(0.1), shade: rng.next() });
    }
    return trees;
  });
}
