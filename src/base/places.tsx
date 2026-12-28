import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { container, finish, paint, placed, QUAY, Solid } from '../three';
import type { Point } from '../three';
import { bar, beam, box, cable, lattice, panel, pipe, rod, skin, turned } from '../three/shapes';

/** One place in the harbour: what stands there, where its sign is, and what can be pressed. */
export interface Place {
  at: Point;
  /** What stands there, measured from `at`. The workshop has none: its boat and crane are there already. */
  make?: () => BufferGeometry;
  /** Where the sign stands, measured from `at`. */
  sign: Point;
  /** The box that can be pressed, measured from `at`. */
  press: { size: Point; middle: Point };
}

const steel = finish.darkSteel;
const ochre = finish.painted('#c08a2c', 0.5);
const white = finish.painted('#dcdcd2', 0.45);
const red = finish.painted('#a5301e', 0.5);

/** A timber catapult with a counterweight, aimed out over the water (−z). */
function catapult(): BufferGeometry {
  const solid = new Solid();
  const wood = finish.timber;
  for (const x of [-1, 1]) {
    solid.add(box(0.36, 0.36, 6.4, 0.04).translate(x, 0.35, 0), wood);
    solid.add(beam([x, 0.4, -1.9], [x * 0.75, 4.2, 0], 0.26), wood).add(beam([x, 0.4, 1.9], [x * 0.75, 4.2, 0], 0.26), wood);
    solid.add(beam([x * 0.92, 1.8, -1.2], [x * 0.92, 1.8, 1.2], 0.18), wood);
    for (const z of [-2.5, 2.5]) solid.add(rod([x * 1.18, 0.42, z], [x * 1.42, 0.42, z], 0.42, 18), steel);
  }
  for (const z of [-2.9, -1.2, 1.2, 2.9]) solid.add(box(2.3, 0.3, 0.3, 0.03).translate(0, 0.36, z), wood);
  solid.add(rod([-1, 4.2, 0], [1, 4.2, 0], 0.11, 12), finish.steel);
  // The arm, drawn back and ready.
  solid.add(beam([0, 5.1, -1.7], [0, 1.1, 5.4], 0.3, 0.26), wood);
  for (const t of [0.12, 0.24, 0.5, 0.8]) solid.add(beam([0, 5.1 - 4 * t, -1.7 + 7.1 * t], [0, 5.02 - 4 * t, -1.56 + 7.1 * t], 0.36, 0.32), steel);
  solid.add(box(1.25, 1.2, 1.1, 0.05).translate(0, 4.05, -1.85), finish.painted('#5a605f', 0.8));
  solid.add(turned([[0, 0], [0.05, 0.3], [0.3, 0.46], [0.3, 0.4], [0.1, 0.24], [0.08, 0]], 20).translate(0, 1.15, 5.3), steel);
  solid.add(turned([[-0.3, 0], [-0.22, 0.2], [0, 0.3], [0.22, 0.2], [0.3, 0]], 16).translate(0, 1.52, 5.3), finish.painted('#8b8d88', 0.6));
  return solid.build();
}

/** An unfinished truss bridge out to a pillar in the channel. The last piece is missing. */
function bridge(): BufferGeometry {
  const solid = new Solid();
  const concrete = finish.painted('#8f8a80', 0.9);
  const green = finish.painted('#3f6a60', 0.6);
  solid.add(box(3.4, 7, 5.4, 0.1).translate(-20.5, -3.3, 0), concrete);
  solid.add(box(4, 0.6, 6, 0.06).translate(-20.5, -0.1, 0), concrete);
  const span = (from: number, to: number, bays: number) => {
    for (const z of [-2, 2]) {
      solid.add(lattice([from, 1.35, z], [to, 1.35, z], 0.3, 2.1, bays, 0.14), green);
      solid.add(rod([from, 2.75, z], [to, 2.75, z], 0.03, 6), white);
    }
    for (let x = Math.min(from, to); x < Math.max(from, to) - 0.2; x += 0.42) solid.add(bar(0.36, 0.09, 3.8).translate(x + 0.2, 0.35, 0), finish.timber);
  };
  span(0.6, -11, 6);
  span(-15.4, -22, 4);
  return solid.build();
}

/** A six-wheeled rover on a square of sand. */
function rover(): BufferGeometry {
  const solid = new Solid();
  const sand = finish.painted('#a5603a', 0.3);
  solid.add(skin((u, v, out) => {
    const hills = Math.sin(u * 9 + v * 4) * Math.sin(v * 8) * 0.16 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
    out.set(u * 5.8 - 2.9, 0.28 + hills, 2.9 - v * 5.8);
  }, 28, 28), sand);
  for (const side of [-3, 3]) solid.add(box(6.2, 0.42, 0.2, 0.03).translate(0, 0.21, side), finish.timber).add(box(0.2, 0.42, 6, 0.03).translate(side, 0.21, 0), finish.timber);
  for (const [x, z, r] of [[-2, -1.8, 0.4], [2.1, 1.7, 0.32], [1.9, -2, 0.25]] as const) solid.add(turned([[-r * 0.4, r], [r * 0.3, r * 0.85], [r * 0.7, r * 0.3], [r * 0.7, 0]], 7).translate(x, 0.32, z), finish.painted('#7c4a32', 0.6));
  for (const z of [-0.85, 0.85]) {
    for (const x of [-1.05, 0, 1.05]) {
      solid.add(rod([x, 0.62, z - 0.16], [x, 0.62, z + 0.16], 0.34, 18), finish.rubber).add(rod([x, 0.62, z - 0.18], [x, 0.62, z + 0.18], 0.18, 12), finish.steel);
    }
    solid.add(pipe([[-1.05, 0.62, z * 0.75], [-0.5, 1.15, z * 0.75], [0.4, 1.15, z * 0.75], [1.05, 0.62, z * 0.75]], 0.05, 0.2), steel);
  }
  solid.add(box(1.9, 0.4, 1.05, 0.05).translate(0, 1.32, 0), white);
  solid.add(box(1.3, 0.05, 1.9, 0.01).rotateX(0.12).translate(-0.4, 1.68, 0), finish.painted('#22314f', 0.1));
  solid.add(rod([0.7, 1.5, 0], [0.7, 2.4, 0], 0.045), white).add(box(0.24, 0.2, 0.5, 0.03).translate(0.72, 2.46, 0), white);
  solid.add(turned([[0, 0.03], [0.06, 0.24], [0.14, 0.36], [0.12, 0.36], [0.04, 0.22], [0.02, 0]], 18).rotateX(-0.6).translate(-0.7, 1.85, 0.2), white);
  return solid.build();
}

/** A strong room of steel and concrete with a round door. The door faces +z. */
function vault(): BufferGeometry {
  const solid = new Solid();
  const wall = finish.painted('#7b7f80', 0.7);
  solid.add(box(4.6, 4, 3.6, 0.12).translate(0, 2, 0), wall);
  solid.add(box(5, 0.35, 4, 0.06).translate(0, 4.1, 0), wall);
  const z = 1.8;
  solid.add(turned([[0, 1.72], [0.16, 1.72], [0.22, 1.62], [0.22, 1.4], [0, 1.4]], 36).rotateX(Math.PI / 2).translate(0, 2, z), steel);
  solid.add(turned([[0, 1.4], [0.24, 1.36], [0.3, 1.2], [0.3, 0.5], [0.38, 0.45], [0.38, 0]], 36).rotateX(Math.PI / 2).translate(0, 2, z), finish.steel);
  for (let i = 0; i < 12; i += 1) {
    const turn = (i * Math.PI) / 6;
    solid.add(turned([[0, 0.09], [0.1, 0.09], [0.12, 0]], 10).rotateX(Math.PI / 2).translate(Math.cos(turn) * 1.02, 2 + Math.sin(turn) * 1.02, z + 0.29), finish.bronze);
  }
  for (let i = 0; i < 3; i += 1) {
    const turn = 0.4 + (i * Math.PI) / 3;
    const [x, y] = [Math.cos(turn) * 0.62, Math.sin(turn) * 0.62];
    solid.add(rod([-x, 2 - y, z + 0.6], [x, 2 + y, z + 0.6], 0.045), finish.bronze);
  }
  solid.add(rod([0, 2, z + 0.3], [0, 2, z + 0.68], 0.12, 14), finish.bronze);
  for (const y of [1.1, 2.9]) solid.add(rod([-1.75, y - 0.3, z + 0.18], [-1.75, y + 0.3, z + 0.18], 0.14, 12), steel);
  return solid.build();
}

/** An open fishing boat with a small wheelhouse. It lies in the water: `at` is on the surface, and the bow points at +z. */
function fishing(): BufferGeometry {
  const solid = new Solid();
  const half = (u: number): number => 1.15 * Math.min(1, Math.sqrt(Math.max(0, 1 - ((u - 0.35) / 0.66) ** 3)) || 0) * (u < 0.35 ? 0.86 + u * 0.4 : 1);
  const rim = (u: number): number => 0.85 + 0.6 * Math.max(0, u - 0.3) ** 2;
  const side = (sign: number) => skin((u, v, out) => {
    const across = half(u) * v ** 0.45;
    const y = -0.5 + (rim(u) + 0.5) * v;
    out.set(across * (sign > 0 ? 1 : -1), y, -3 + u * 6);
  }, 24, 10);
  const flip = (geometry: BufferGeometry): BufferGeometry => {
    geometry.setIndex([...geometry.index!.array].reverse());
    geometry.computeVertexNormals();
    return geometry;
  };
  solid.add(flip(side(1)), white).add(side(-1), white).add(side(1), white).add(flip(side(-1)), white);
  solid.add(panel([[-1, 0.25, 2], [-1.05, 0.25, -2.95], [1.05, 0.25, -2.95], [1, 0.25, 2]].reverse() as unknown as [Point, Point, Point, Point], 0.04), finish.timber);
  solid.add(panel([[-0.95, -0.4, -2.98], [-0.95, 0.85, -2.98], [0.95, 0.85, -2.98], [0.95, -0.4, -2.98]], 0.05), white);
  for (const s of [-1, 1]) solid.add(cable(Array.from({ length: 10 }, (_, i): Point => [half(i / 9) * s, rim(i / 9) + 0.02, -3 + (i / 9) * 6]), 0.06, 30, 6), finish.painted('#2f5f7c', 0.5));
  solid.add(box(1.25, 1.5, 1.3, 0.06).translate(0, 1.1, 0.6), white).add(box(1.45, 0.08, 1.6, 0.03).translate(0, 1.9, 0.6), red);
  solid.add(box(1.28, 0.45, 1.33, 0.03).translate(0, 1.45, 0.6), finish.glass);
  solid.add(rod([0, 1.9, 0.3], [0, 3.5, 0.2], 0.04), white).add(rod([0, 3.2, 0.2], [0, 1.9, -2.6], 0.02, 5), steel);
  solid.add(turned([[-0.3, 0.32], [0.3, 0.32]], 16).rotateZ(Math.PI / 2).translate(0, 0.75, -1.3), finish.rope);
  for (const x of [-0.6, 0.5]) solid.add(box(0.6, 0.35, 0.45, 0.03).translate(x, 0.45, -2.4), finish.painted('#b4551f', 0.4));
  return solid.build();
}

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

/** A tower of steel frames and floors, half built. */
function tower(): BufferGeometry {
  const solid = new Solid();
  const grey = finish.painted('#8c9296', 0.5);
  for (let floor = 0; floor < 5; floor += 1) {
    const half = 1.9 - floor * 0.18;
    const y = floor * 2;
    solid.add(box(half * 2 + 0.4, 0.2, half * 2 + 0.4, 0.03).translate(0, y + 0.1, 0), grey);
    if (floor === 4) break;
    for (const x of [-half, half]) for (const z of [-half, half]) solid.add(beam([x, y + 0.2, z], [x, y + 2, z], 0.2), red);
    for (const s of [-half, half]) {
      solid.add(beam([-half, y + 0.25, s], [half, y + 1.95, s], 0.08), red).add(beam([half, y + 0.25, s], [-half, y + 1.95, s], 0.08), red);
      solid.add(beam([s, y + 0.25, -half], [s, y + 1.95, half], 0.08), red).add(beam([s, y + 0.25, half], [s, y + 1.95, -half], 0.08), red);
    }
  }
  return solid.build();
}

/** A site office in a container, for a game without a place of its own yet. */
function office(): BufferGeometry {
  const solid = new Solid();
  solid.add(box(0.95, 2, 0.08, 0.02).translate(1.7, 1.12, 1.23), white);
  solid.add(box(2, 0.9, 0.06, 0.02).translate(-0.9, 1.5, 1.23), white).add(box(1.84, 0.74, 0.08, 0.01).translate(-0.9, 1.5, 1.24), finish.glass);
  solid.add(box(1.3, 0.2, 0.8, 0.03).translate(1.7, 0.1, 1.7), steel);
  return mergeGeometries([container('#4d6a62'), solid.build()]);
}

const PLACES: Record<string, Place> = {
  workshop: { at: [0, QUAY, -4], sign: [-6.3, 0, 7.6], press: { size: [10, 9, 20], middle: [0, 4, 0] } },
  catapult: { at: [-9.1, QUAY, -26], make: () => catapult().scale(1.15, 1.15, 1.15), sign: [3, 0, 6], press: { size: [5, 7, 11], middle: [0, 3, 1] } },
  bridge: { at: [-9, QUAY, 9.5], make: bridge, sign: [1.7, 0, 3.6], press: { size: [23, 5, 6], middle: [-11, 1, 0] } },
  rover: { at: [0.5, QUAY, 17], make: rover, sign: [1.2, 0, 4], press: { size: [6.4, 3, 6.4], middle: [0, 1.4, 0] } },
  vault: { at: [15, QUAY, 5.5], make: () => vault().rotateY(-0.5), sign: [-3.8, 0, 2], press: { size: [5.4, 4.6, 5.4], middle: [0, 2.2, 0] } },
  fishing: { at: [-12.4, 0, -6], make: () => fishing().scale(1.35, 1.35, 1.35), sign: [4.6, QUAY, 2.4], press: { size: [4, 5, 9], middle: [0, 2, 0] } },
  'snakes-and-ladders': { at: [10.5, QUAY, 17], make: snakesAndLadders, sign: [0, 0, 4.8], press: { size: [7.4, 1.4, 7.4], middle: [0, 0.6, 0] } },
  tower: { at: [27, QUAY, -14], make: tower, sign: [-7.6, 0, 3.4], press: { size: [5, 9, 5], middle: [0, 4.4, 0] } },
};

/** Where the site offices stand, in the order they are taken. */
const OFFICES: readonly Point[] = [[21.5, QUAY, 7.5], [6, QUAY, 27], [17, QUAY, 28], [6, QUAY, 34], [27, QUAY, 24], [-4, QUAY, 38], [17, QUAY, 36], [28, QUAY, 32]];

/** The place of every activity. One that is not known here gets a site office, so a new game never needs a change here. */
export function placesFor(slugs: readonly string[]): (Place & { slug: string })[] {
  let offices = 0;
  return slugs.map((slug) => {
    const known = Object.hasOwn(PLACES, slug) ? PLACES[slug] : undefined;
    if (known) return { slug, ...known };
    const [x, y, z] = OFFICES[offices % OFFICES.length]!;
    // More than there is room for stand on top of the first ones.
    const at: Point = [x, y + Math.floor(offices / OFFICES.length) * 2.7, z];
    offices += 1;
    return { slug, at, make: () => office().rotateY(-0.45), sign: [-1.4, 2.6, 0], press: { size: [6.4, 3, 4.6], middle: [0, 1.4, 0] } };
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
