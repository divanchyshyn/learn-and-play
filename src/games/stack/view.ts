import type { View } from '../../three/framing';
import type { Kind } from './rules';

/** One container with the air around it, in metres. All are as long as they are wide and high, so that they can be counted as squares. */
export const CELL = 2.5;
/** Degrees above the ground. The drawings are seen from about 35, and a little more shows more of the tops. */
export const PITCH = 36;
/** The picture looks away from the evening sun, so that it shines on the containers. */
export const FACES = -84;
const TURN = (FACES * Math.PI) / 180;

/** What must be in the picture, in metres to the right, up and towards the player, from the middle of the ground that is built on. */
interface Room {
  size: readonly [number, number, number];
  center: readonly [number, number, number];
}
const ROOM: Readonly<Record<Kind | 'buildLow' | 'viewsTall' | 'above', Room>> = {
  build: { size: [10.6, 7.5, 9], center: [0, 4.4, 0] },
  views: { size: [10.6, 7.5, 9], center: [0, 4.4, 0] },
  cubes: { size: [10.6, 8, 13], center: [0, 3.4, -3] },
  volume: { size: [15, 8, 12], center: [0, 3, 0] },
  /** Where the scene is low and wide: the drawing stands to the left of the squares. */
  buildLow: { size: [10.6, 7.5, 9], center: [-5.6, 4, 0] },
  /** On a screen that is as high as it is wide: the drawings lie along the whole top. */
  viewsTall: { size: [10.6, 11, 9], center: [0, 6, 0] },
  above: { size: [11.5, 1, 11.5], center: [0, 0, 0] },
};

/** Room for containers that stand on the ground at these places. */
export function around(places: readonly (readonly [number, number, number])[]): Room {
  const [xs, zs] = [places.map(([x]) => x), places.map(([, , z]) => z)];
  const reach = (values: readonly number[], more: number): [middle: number, size: number] => {
    const [least, most] = [Math.min(...values), Math.max(...values)];
    return [(least + most) / 2, most - least + more];
  };
  // Cornerwise a container is wider.
  const [[x, wide], [z, deep]] = [reach(xs, CELL * 1.6), reach(zs, CELL * 1.6)];
  // Nothing stands in the corners of such a box, so it may be less deep than they reach.
  return { size: [wide, CELL, deep * 0.55], center: [x, CELL * 0.6, z + 0.6] };
}

/** As the camera wants it: in the world, where the whole scene is turned by `FACES`. */
export function viewOf(what: keyof typeof ROOM | Room, ground = 0): View {
  const { size: [right, up, near], center: [x, y, z] } = typeof what === 'string' ? ROOM[what] : what;
  const [cos, sin] = [Math.cos(TURN), Math.sin(TURN)];
  return {
    size: [Math.abs(right * cos) + Math.abs(near * sin), up, Math.abs(right * sin) + Math.abs(near * cos)],
    center: [x * cos + z * sin, y + ground, z * cos - x * sin],
    around: FACES, above: what === 'above' ? 82 : PITCH, margin: 1.02,
  };
}
