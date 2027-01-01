import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { container, finish, paint, placed, QUAY, Solid } from '../three';
import type { Point } from '../three';
import { bar, box } from '../three/shapes';
import { steel, white } from './place';
import type { GamePlace, Press } from './place';

const WORKSHOP = 'workshop';

/** One place in the harbour: what stands there, where its sign is, and what can be pressed. */
export interface Place {
  at: Point;
  /** What stands there, measured from `at`. The workshop has none: its boat and crane are there already. */
  make?: () => BufferGeometry;
  /** Where the sign stands, measured from `at`. */
  sign: Point;
  /** The box that can be pressed, measured from `at`. */
  press: Press;
}

/** A site office in a container, for a game without a place of its own yet. */
function office(): BufferGeometry {
  const solid = new Solid();
  solid.add(box(0.95, 2, 0.08, 0.02).translate(1.7, 1.12, 1.23), white);
  solid.add(box(2, 0.9, 0.06, 0.02).translate(-0.9, 1.5, 1.23), white).add(box(1.84, 0.74, 0.08, 0.01).translate(-0.9, 1.5, 1.24), finish.glass);
  solid.add(box(1.3, 0.2, 0.8, 0.03).translate(1.7, 0.1, 1.7), steel);
  return mergeGeometries([container('#4d6a62'), solid.build()]);
}

type Spot = Omit<Place, 'make'>;

/** Where each game stands. What stands there is in the folder of the game, and nothing is seen until the game is there. */
export const SPOTS: Readonly<Record<string, Spot>> = {
  workshop: { at: [0, QUAY, -4], sign: [-6.3, 0, 7.6], press: { size: [10, 9, 20], middle: [0, 4, 0] } },
  catapult: { at: [-9.1, QUAY, -26], sign: [3, 0, 6], press: { size: [5, 7, 11], middle: [0, 3, 1] } },
  bridge: { at: [-9, QUAY, 9.5], sign: [1.7, 0, 3.6], press: { size: [23, 5, 6], middle: [-11, 1, 0] } },
  rover: { at: [0.5, QUAY, 17], sign: [1.2, 0, 4], press: { size: [6.4, 3, 6.4], middle: [0, 1.4, 0] } },
  vault: { at: [15, QUAY, 5.5], sign: [-3.8, 0, 2], press: { size: [5.4, 4.6, 5.4], middle: [0, 2.2, 0] } },
  fishing: { at: [-12.4, 0, -6], sign: [4.6, QUAY, 2.4], press: { size: [4, 5, 9], middle: [0, 2, 0] } },
  'snakes-and-ladders': { at: [10.5, QUAY, 17], sign: [0, 0, 4.8], press: { size: [7.4, 1.4, 7.4], middle: [0, 0.6, 0] } },

  // Set aside for games that are planned. Nothing is seen here until they come. `press.size` is the room each has around `at`,
  // in metres, and the sign is at its edge. The first three stand in the sea, where y = 0 is the water: the model brings its own
  // ground, also under the sign, up to the height of `sign[1]`.
  /** By the open water, in front of the float where the drone lands. Above 4 m it hides the drone. */
  sonar: { at: [-20.7, 0, -13.2], sign: [0.9, 0.8, 2.3], press: { size: [5, 4, 5], middle: [0, 2, 0] } },
  /** The end of a breakwater. A mast may be 9 m, but what is wide must be low: the seaplane lies behind it. */
  signals: { at: [-28.9, 0, -12.2], sign: [0.2, 1.2, 1.8], press: { size: [4, 9, 4], middle: [0, 4.5, 0] } },
  /** The ferry quay, beside the unfinished bridge. Keep it slender above 2 m: the sonar is behind it. */
  clock: { at: [-21.2, 0, 0.9], sign: [0.8, 1, 1.8], press: { size: [4, 6, 4], middle: [0, 3, 0] } },
  /** At the head of the slip, by the bow of the hull. Above 2.4 m it hides the hull. */
  plates: { at: [-2.6, QUAY, 11.4], sign: [3.1, 0, -0.6], press: { size: [3.8, 2.4, 3.6], middle: [0, 1.2, 0] } },
  /** Beside the containers. A string of lights hangs 5.8 m above its right corner at the back. */
  stack: { at: [18.4, QUAY, 17], sign: [-2.6, 0, 2.4], press: { size: [5, 4.5, 5], middle: [0, 2.2, 0] } },
};

const MODELS: Readonly<Record<string, GamePlace>> = Object.fromEntries(
  Object.entries(import.meta.glob<{ default: GamePlace }>('../games/*/place.ts', { eager: true })).map(([path, { default: place }]) => [path.split('/').at(-2)!, place]),
);

/** Where the site offices stand, in the order they are taken. */
const OFFICES: readonly Point[] = [[21.5, QUAY, 7.5], [6, QUAY, 27], [17, QUAY, 28], [6, QUAY, 34], [27, QUAY, 24], [-4, QUAY, 38], [17, QUAY, 36], [28, QUAY, 32]];

const own = <T,>(record: Readonly<Record<string, T>>, slug: string): T | undefined => (Object.hasOwn(record, slug) ? record[slug] : undefined);

/** The place of every activity. Without a spot or a `place.ts` of its own, a game gets a site office, so a new one never needs a change here. */
export function placesFor(slugs: readonly string[]): (Place & { slug: string })[] {
  let offices = 0;
  return slugs.map((slug) => {
    const model = own(MODELS, slug);
    const spot = own(SPOTS, slug);
    if (spot && (model || slug === WORKSHOP)) return { slug, ...spot, ...model };
    const [x, y, z] = OFFICES[offices % OFFICES.length]!;
    // More than there is room for stand on top of the first ones.
    const at: Point = [x, y + Math.floor(offices / OFFICES.length) * 2.7, z];
    offices += 1;
    return { slug, at, make: () => office().rotateY(-0.45), sign: [-1.4, 2.6, 0], press: { size: [6.4, 3, 4.6], middle: [0, 1.4, 0] }, ...model };
  });
}

/** How high the sign is. Its middle is above the ground on two posts. */
export const SIGN = { height: 1.5, middle: 2.2 } as const;

/** Everything that stands at these places, in one piece. */
export function buildPlaces(places: readonly Place[]): BufferGeometry {
  return mergeGeometries(places.flatMap(({ at, make, sign }) => {
    const posts = new Solid();
    for (const x of [-0.55, 0.55]) posts.add(bar(0.12, SIGN.middle, 0.12).translate(x, SIGN.middle / 2, -0.1), steel);
    const foot = placed(posts.build(), [at[0] + sign[0], at[1] + sign[1], at[2] + sign[2]], SIGN_TURN);
    return make ? [placed(make(), at), foot] : [foot];
  }));
}

/** The signs face the camera of the base. */
export const SIGN_TURN = -32;
export const SIGN_COLOURS = { colour: '#f2f3ef', background: paint.hullBlue };
