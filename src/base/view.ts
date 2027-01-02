import { PerspectiveCamera, Vector3 } from 'three';
import { framing } from '../three/framing';
import type { View } from '../three/framing';
import type { Point } from '../three/shapes';

/** The camera of the base, as plain numbers, so that a test can ask where something is in the picture. */

/** From where the harbour is seen, in degrees. The signs face it. */
const AROUND = -32;
const turn = (AROUND * Math.PI) / 180;
/** Sideways in the picture, as x and z. */
const right = [Math.cos(turn), -Math.sin(turn)] as const;
/** The signs stop so far from the edge, as a part of half the picture. */
const INSIDE = 0.95;

/** The middle of a sign to choose, and about half its width in metres. */
export interface Seen {
  middle: Point;
  half: number;
}

const isUpright = (aspect: number): boolean => aspect < 1.1;

/** The harbour, so many metres wide and pulled so far to the side. */
export const viewOf = (aspect: number, wide: number, shift: number): View => {
  const upright = isUpright(aspect);
  const [x, y, z] = upright ? [-1, 10.5, -3] as const : [1, 8.6, -4] as const;
  return {
    size: upright ? [wide, 10, 24] : [wide, 8, 34], center: [x + right[0] * shift, y, z + right[1] * shift],
    around: AROUND, above: upright ? 10.5 : 10, margin: 1,
  };
};
/** How far a finger can pull it to each side. */
export const reachOf = (aspect: number): number => (isUpright(aspect) ? 20 : 12);

/** How far to the side the picture may be and still hold every sign whole: from and to. The first is larger when it cannot. */
function room(signs: readonly Seen[], aspect: number, fov: number, wide: number): [number, number] {
  const { position, target } = framing(viewOf(aspect, wide, 0), fov, aspect);
  const ahead = target.clone().sub(position).normalize();
  const slope = Math.tan((fov * Math.PI) / 360) * aspect * INSIDE;
  let [from, to] = [-Infinity, Infinity];
  for (const { middle, half } of signs) {
    const [x, y, z] = [middle[0] - position.x, middle[1] - position.y, middle[2] - position.z];
    const aside = x * right[0] + z * right[1];
    const reach = (x * ahead.x + y * ahead.y + z * ahead.z) * slope;
    from = Math.max(from, aside + half - reach);
    to = Math.min(to, aside - half + reach);
  }
  return [from, to];
}

/**
 * Where the picture begins, and how many metres it shows: it goes back until both places to choose from are in it. An upright screen
 * has them in the middle. A wide one shows nearly everything, and only moves for what would be cut off.
 */
export function wayTo(signs: readonly Seen[], aspect: number, fov: number): { home: number; wide: number } {
  const least = isUpright(aspect) ? 21 : 42;
  if (signs.length === 0) return { home: 0, wide: least };
  for (let wide = least; ; wide += 1) {
    const [from, to] = room(signs, aspect, fov, wide);
    if (from > to && wide < least + 45) continue;
    return { home: isUpright(aspect) ? (from + to) / 2 : Math.min(to, Math.max(from, 0)), wide };
  }
}

/** Where a point of the harbour is in the first picture: from −1 at the left and at the bottom to 1. */
export function inPicture(point: Point, signs: readonly Seen[], aspect: number, fov: number): readonly [x: number, y: number] {
  const { home, wide } = wayTo(signs, aspect, fov);
  const { position, target } = framing(viewOf(aspect, wide, home), fov, aspect);
  const camera = new PerspectiveCamera(fov, aspect, 0.1, 1500);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const { x, y } = new Vector3(...point).project(camera);
  return [x, y];
}
