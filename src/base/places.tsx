import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { container, finish, paint, placed, QUAY, Solid } from '../three';
import type { Point } from '../three';
import { bar, box } from '../three/shapes';
import { steel, white } from './place';
import type { GamePlace, Press } from './place';
import { SPOTS } from './spots';
import type { Seen } from './view';

export { SPOTS };

const WORKSHOP = 'workshop';

/** One place in the harbour: what stands there, where its sign is, and what can be pressed. */
export interface Place {
  at: Point;
  /** What stands there, measured from `at`. The workshop has none: its boat and crane are there already. */
  make?: () => BufferGeometry;
  /** Where the sign stands, measured from `at`. */
  sign: Point;
  /** So many metres more under the sign. */
  tall?: number;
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
/** During a shift: the sign of a place to choose, and that of a closed one. */
export const LIT_SIGN = { height: 2, middle: 2.7 } as const;
export const SHUT_SIGN = { height: 0.95, middle: 2.2 } as const;

/** The signs of the places to choose from, for the camera: where each is, and about how wide it gets. */
export const litSigns = (places: readonly { slug: string; title: string }[]): Seen[] =>
  placesFor(places.map(({ slug }) => slug)).map(({ at, sign, tall = 0 }, i) => ({
    middle: [at[0] + sign[0], at[1] + sign[1] + tall + LIT_SIGN.middle, at[2] + sign[2]],
    half: (LIT_SIGN.height * (places[i]!.title.length * 0.4 + 0.6)) / 2,
  }));

/** Everything that stands at these places, in one piece. */
export function buildPlaces(places: readonly (Place & { lit?: boolean })[]): BufferGeometry {
  return mergeGeometries(places.flatMap(({ at, make, sign, tall = 0, lit }) => {
    const posts = new Solid();
    const middle = (lit ? LIT_SIGN.middle : SIGN.middle) + tall;
    for (const x of [-0.55, 0.55]) posts.add(bar(0.12, middle, 0.12).translate(x, middle / 2, -0.1), steel);
    // A lit sign has a lamp on an arm above it.
    if (lit) posts.add(bar(0.09, 1.7, 0.09).translate(0, middle + 0.85, -0.14), steel).add(box(0.3, 0.14, 0.7, 0.04).translate(0, middle + 1.66, 0.14), steel);
    const foot = placed(posts.build(), [at[0] + sign[0], at[1] + sign[1], at[2] + sign[2]], SIGN_TURN);
    return make ? [placed(make(), at), foot] : [foot];
  }));
}

/** The signs face the camera of the base. */
export const SIGN_TURN = -32;
export const SIGN_COLOURS = { colour: '#f2f3ef', background: paint.hullBlue };
export const SHUT_COLOURS = { colour: '#a7adac', background: '#2b3336' };
