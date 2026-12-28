import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from '../../three/look';
import { bar, beam, box, cable, outline, panel, pipe, propeller, rod, turned, walls } from '../../three/shapes';
import type { Point } from '../../three/shapes';
import { finish, Solid } from '../../three/solid';
import { bulwarkInside, deck, deckHeight, follow, strip } from './hull';

const white = finish.painted(paint.white, 0.32);
const deckPaint = finish.painted(paint.deck, 0.75);
const ochre = finish.painted('#c98412', 0.35);
const black = finish.painted(paint.black, 0.3);
const orange = finish.painted('#c8431a', 0.2);

/** Deck, bulwark, cap rail and the rubber strip: what is welded to the hull from the start. */
export function fittedHull(): BufferGeometry {
  const solid = new Solid()
    .add(deck(HOLD), deckPaint)
    .add(bulwarkInside(), finish.painted(paint.white, 0.5))
    .add(strip(2, -0.04, 0.075), black)
    .add(strip(0.985, 0.03, 0.15), finish.rubber);
  // Stays that hold the bulwark up.
  for (let i = 3; i < 31; i += 2) {
    for (const [x, y, z] of [follow(1, -0.12)[i]!]) {
      for (const side of [1, -1]) solid.add(panel([[x, y, z * side], [x, y, (z - 0.32) * side], [x, y + 0.55, (z - 0.06) * side], [x, y + 0.55, z * side]], 0.03), white);
    }
  }
  // The skeg in front of the propeller.
  solid.add(panel([[-7.1, 0, 0.09], [-2.6, 0, 0.09], [-2.6, 0.25, 0.09], [-6.9, 1.6, 0.09]], 0.001), finish.painted('#7e2a1c', 0.6));
  solid.add(panel([[-2.6, 0, -0.09], [-7.1, 0, -0.09], [-6.9, 1.6, -0.09], [-2.6, 0.25, -0.09]], 0.001), finish.painted('#7e2a1c', 0.6));
  solid.add(beam([-7.1, 0.02, 0], [6.3, 0.02, 0], 0.2, 0.12), finish.painted('#6d2418', 0.6));
  hold(solid);
  // Hatches and ventilators.
  for (const side of [1, -1]) {
    solid.add(box(0.9, 0.09, 0.7, 0.03).translate(-5.2, deckHeight(-5.2) + 0.14, 1.5 * side), deckPaint);
    solid.add(pipe([[-2.3, deckHeight(-2.3), 2.25 * side], [-2.3, deckHeight(-2.3) + 0.95, 2.25 * side], [-2.62, deckHeight(-2.3) + 0.95, 2.25 * side], [-2.62, deckHeight(-2.3) + 0.7, 2.25 * side]], 0.09, 0.16), white);
  }
  return solid.build();
}

/** A window in a frame, on a wall with these four corners. */
function pane(solid: Solid, [a, b, c, d]: readonly [Point, Point, Point, Point], frame = 0.055): void {
  const middle: Point = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4];
  const grow = (p: Point): Point => {
    const away = [p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]] as const;
    const f = 1 + frame / Math.hypot(...away) * 1.4;
    return [middle[0] + away[0] * f, middle[1] + away[1] * f, middle[2] + away[2] * f];
  };
  solid.add(panel([grow(a), grow(b), grow(c), grow(d)], 0.03), black);
  solid.add(panel([a, b, c, d], 0.036), finish.glass);
}

function railing(solid: Solid, posts: readonly Point[], height = 0.95): void {
  const lift = (p: Point, y: number): Point => [p[0], p[1] + y, p[2]];
  posts.forEach((post, i) => {
    solid.add(rod(post, lift(post, height), 0.022, 6), white);
    const next = posts[i + 1];
    if (next) for (const y of [height, height * 0.66, height * 0.33]) solid.add(rod(lift(post, y), lift(next, y), y === height ? 0.026 : 0.014, 6), white);
  });
}

const porthole = (x: number, y: number, z: number, side: number): [ring: BufferGeometry, glass: BufferGeometry] => {
  const turn = (g: BufferGeometry) => g.rotateX((Math.PI / 2) * side).translate(x, y, z);
  return [
    turn(turned([[0, 0.23], [0.05, 0.23], [0.06, 0.2], [0.04, 0.16], [0, 0.16]], 20)),
    turn(turned([[0.02, 0.17], [0.025, 0]], 20)),
  ];
};

export const HOUSE = { x0: -1.6, x1: 4.1, half: 1.95, top: 5.45 } as const;

export function deckhouse(): BufferGeometry {
  const { x0, x1, half, top } = HOUSE;
  const solid = new Solid();
  const line = outline(x0, x1, half, 0.9, 0.25, 8);
  const foot = deckHeight(0) - 0.05;
  solid.add(walls([{ y: foot, line }, { y: foot + 0.22, line }], false), black);
  solid.add(walls([{ y: foot + 0.22, line }, { y: top, line }], false), white);
  const roof = outline(x0 - 0.35, x1 + 0.18, half + 0.2, 1, 0.3, 8);
  solid.add(walls([{ y: top, line }, { y: top, line: roof }, { y: top + 0.09, line: roof }], false), white);
  solid.add(walls([{ y: top + 0.09, line: roof }, { y: top + 0.1, line: roof.map(([x, z]) => [x * 0.995, z * 0.99] as const) }]), deckPaint);
  for (const side of [1, -1]) {
    for (const x of [0.5, 1.6, 2.7]) {
      const [ring, glass] = porthole(x, foot + 1.55, half * side, side);
      solid.add(ring, finish.bronze).add(glass, finish.glass);
    }
    // A watertight door with its handles.
    solid.add(box(0.84, 1.8, 0.07, 0.03).translate(-0.75, foot + 1.22, (half + 0.02) * side), white);
    solid.add(box(0.7, 1.64, 0.05, 0.02).translate(-0.75, foot + 1.22, (half + 0.06) * side), finish.painted('#cfcfc5', 0.4));
    for (const y of [0.6, 1.2, 1.85]) solid.add(bar(0.2, 0.035, 0.05).translate(-0.48, foot + y, (half + 0.1) * side), finish.steel);
    solid.add(rod([-0.1, foot + 1.05, (half + 0.09) * side], [3.1, foot + 1.05, (half + 0.09) * side], 0.022), white);
    for (const x of [0, 1.5, 3]) solid.add(rod([x, foot + 1.05, (half - 0.02) * side], [x, foot + 1.05, (half + 0.09) * side], 0.015, 5), white);
    // Life ring.
    solid.add(cable(Array.from({ length: 13 }, (_, i): Point => {
      const a = (i / 12) * Math.PI * 2;
      return [-1.32 + Math.cos(a) * 0.0, foot + 1.5 + Math.sin(a) * 0.3, (half - 0.62) * side + Math.cos(a) * 0.3];
    }), 0.07, 30, 8).translate(-0.36, 0, 0), orange);
    railing(solid, [[3.05, top + 0.1, (half + 0.12) * side], [1.9, top + 0.1, (half + 0.12) * side], [0.7, top + 0.1, (half + 0.12) * side], [-0.6, top + 0.1, (half + 0.12) * side], [-1.85, top + 0.1, (half + 0.12) * side]]);
  }
  railing(solid, [[-1.85, top + 0.1, half + 0.12], [-1.85, top + 0.1, 0.7], [-1.85, top + 0.1, -0.7], [-1.85, top + 0.1, -half - 0.12]]);
  // Ladder to the wheelhouse deck.
  for (const z of [-0.2, 0.2]) solid.add(rod([-1.72, foot + 0.1, z], [-1.72, top + 0.9, z], 0.025), white);
  for (let y = 0.4; y < 2.7; y += 0.3) solid.add(rod([-1.72, foot + y, -0.2], [-1.72, foot + y, 0.2], 0.016, 6), white);
  return solid.build();
}

export const BRIDGE = { x0: 0.55, x1: 3.45, half: 1.55, foot: HOUSE.top + 0.1, sill: HOUSE.top + 1.05, head: HOUSE.top + 2.1 } as const;

/** Windows all round, leaning out at the top so that the sky does not dazzle. */
export function wheelhouse(): BufferGeometry {
  const { x0, x1, half, foot, sill, head } = BRIDGE;
  const solid = new Solid();
  // An angular front: three faces, as on most tugs.
  const plan = (out: number): Point[] => [
    [x1 + out, 0, 0.75], [x1 - 0.55 + out * 0.75, 0, half + out * 0.5], [x0 - out * 0.3, 0, half + out * 0.4],
    [x0 - out * 0.3, 0, -half - out * 0.4], [x1 - 0.55 + out * 0.75, 0, -half - out * 0.5], [x1 + out, 0, -0.75],
  ];
  const [low, high] = [plan(0), plan(0.3)];
  const flat = (points: Point[]) => points.map(([x, , z]) => [x, -z] as const).map(([x, z]) => [x, z] as const);
  // Each face is a plate of its own, so the corners stay sharp.
  const face = (a: Point, b: Point, c: Point, d: Point) => panel([a, b, c, d], 0.02);
  const at = ([x, , z]: Point, y: number): Point => [x, y, z];
  low.forEach((p, i) => {
    const [q, r, s] = [low[(i + 1) % 6]!, high[(i + 1) % 6]!, high[i]!];
    const [a, b, c, d] = [at(q, sill), at(p, sill), at(s, head), at(r, head)];
    solid.add(face(at(q, foot), at(p, foot), at(p, sill), at(q, sill)), white).add(face(a, b, c, d), white);
    const wide = Math.hypot(p[0] - q[0], p[2] - q[2]);
    const count = Math.max(1, Math.round(wide / 0.85));
    const spot = (u: number, v: number): Point => {
      const [bottom, top] = [a, b].map((_, k) => (k ? [d, c] : [a, b])) as [Point[], Point[]];
      const lerp = (m: Point, n: Point, t: number): Point => [m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t, m[2] + (n[2] - m[2]) * t];
      return lerp(lerp(bottom[0]!, bottom[1]!, u), lerp(top[0]!, top[1]!, u), v);
    };
    for (let k = 0; k < count; k += 1) {
      const [from, to] = [(k + 0.09 / (wide / count)) / count, (k + 1 - 0.09 / (wide / count)) / count];
      pane(solid, [spot(from, 0.1), spot(to, 0.1), spot(to, 0.9), spot(from, 0.9)]);
    }
  });
  const roof = flat(plan(0.62));
  const inner = flat(plan(0.3));
  solid.add(walls([{ y: head, line: inner }, { y: head, line: roof }, { y: head + 0.05, line: roof }, { y: head + 0.17, line: flat(plan(0.5)) }]), white);
  solid.add(walls([{ y: foot, line: flat(plan(0.03)) }, { y: foot + 0.14, line: flat(plan(0.03)) }], false), black);
  // Horn, searchlight and a grab rail on the roof.
  solid.add(turned([[0, 0.05], [0.25, 0.05], [0.4, 0.13], [0.4, 0]], 14).rotateZ(-Math.PI / 2).translate(2.6, head + 0.36, 0.55), finish.bronze);
  solid.add(rod([2.7, head + 0.15, 0.55], [2.7, head + 0.36, 0.55], 0.03), black);
  solid.add(rod([3.1, head + 0.15, -0.45], [3.1, head + 0.42, -0.45], 0.04), black);
  solid.add(turned([[0, 0], [0, 0.1], [0.12, 0.17], [0.34, 0.18], [0.34, 0]], 16).rotateZ(-Math.PI / 2).translate(2.95, head + 0.52, -0.45), finish.steel);
  return solid.build();
}

/** Aft on the roof of the deckhouse. */
export function funnel(): BufferGeometry {
  const line = (x0: number, x1: number, half: number) => outline(x0, x1, half, 0.42, 0.34, 7);
  const solid = new Solid()
    .add(walls([{ y: 0, line: line(-0.85, 0.75, 0.62) }, { y: 1.35, line: line(-0.92, 0.6, 0.57) }], false), ochre)
    .add(walls([{ y: 1.35, line: line(-0.92, 0.6, 0.57) }, { y: 1.72, line: line(-0.94, 0.56, 0.55) }], false), finish.painted(paint.hullBlue, 0.3))
    .add(walls([{ y: 1.72, line: line(-0.94, 0.56, 0.55) }, { y: 2.2, line: line(-0.97, 0.51, 0.53) }, { y: 2.2, line: line(-0.9, 0.44, 0.46) }, { y: 2.05, line: line(-0.9, 0.44, 0.46) }]), black)
    .add(walls([{ y: 0, line: line(-0.95, 0.85, 0.72) }, { y: 0.08, line: line(-0.95, 0.85, 0.72) }]), black);
  for (const z of [-0.2, 0.2]) solid.add(pipe([[-0.2, 1.9, z], [-0.2, 2.5, z], [-0.6, 2.68, z]], 0.12, 0.2, 12), finish.darkSteel);
  // Louvres.
  for (const side of [1, -1]) for (let y = 0.35; y < 1.1; y += 0.13) solid.add(bar(0.7, 0.03, 0.06).rotateX(0.5 * side).translate(-0.12, y, 0.6 * side), black);
  for (const z of [-0.35, 0.35]) solid.add(cable([[0.1, 2.16, z], [0.02, 2.36, z], [-0.1, 2.16, z]], 0.03), finish.steel);
  return solid.build().translate(-0.5, HOUSE.top + 0.1, 0);
}

const PROPELLER = { x: -7.55, y: 0.98, radius: 0.86 } as const;
/** Propeller, shaft and nozzle. */
export function propulsion(): BufferGeometry {
  const ring = turned([[-0.42, 0.96], [-0.42, 1.0], [0.36, 1.14], [0.47, 1.1], [0.42, 1.04], [0.1, 0.93], [-0.2, 0.93], [-0.42, 0.96]], 40).rotateZ(-Math.PI / 2);
  return new Solid()
    .add(propeller(4, PROPELLER.radius, 0.17, 1.3).translate(PROPELLER.x, PROPELLER.y, 0), finish.bronze)
    .add(ring.translate(PROPELLER.x, PROPELLER.y, 0), finish.painted('#7e2a1c', 0.5))
    .add(rod([PROPELLER.x, PROPELLER.y, 0], [-6.4, PROPELLER.y, 0], 0.11, 12), finish.steel)
    .add(beam([PROPELLER.x, PROPELLER.y + 1.05, 0], [PROPELLER.x + 0.1, 2.6, 0], 0.5, 0.16), finish.painted('#7e2a1c', 0.5))
    .build();
}

export function rudder(): BufferGeometry {
  const blade = turned([[0, 0.06], [0, 0.09], [1.95, 0.09], [1.95, 0]], 12);
  const line = Array.from({ length: 20 }, (_, i): [number, number] => {
    const a = (i / 20) * Math.PI * 2;
    const c = (1 + Math.cos(a)) / 2;
    return [-8.95 + c * 0.95, -Math.sin(a) * 0.11 * (0.35 + c)];
  });
  return new Solid()
    .add(walls([{ y: 0.05, line }, { y: 2.02, line }]), finish.painted('#7e2a1c', 0.5))
    .add(blade.translate(-8.25, 0.55, 0), finish.steel)
    .build();
}

/** On top of every post. */
export const BOLLARD_TOPS: readonly Point[] = [
  ...([[5.55, 1.35], [5.55, -1.35], [-6.9, 2.1], [-6.9, -2.1]] as const).flatMap(([x, z]) => [-0.28, 0.28].map((dx): Point => [x + dx, deckHeight(x) + 0.61, z])),
  ...[-0.45, 0.45].map((z): Point => [6.7, deckHeight(6.7) + 1.15, z]),
];

/** Double bollards on the deck, and one strong towing post in the bow. */
export function bollards(): BufferGeometry {
  const post = (height: number, radius: number) => turned([[0, radius], [height * 0.82, radius], [height * 0.84, radius * 1.35], [height * 0.95, radius * 1.35], [height, radius * 1.1], [height, 0]], 18);
  const solid = new Solid();
  for (const [x, z] of [[5.55, 1.35], [5.55, -1.35], [-6.9, 2.1], [-6.9, -2.1]] as const) {
    const y = deckHeight(x) + 0.06;
    solid.add(box(1, 0.06, 0.4, 0.02).translate(x, y, z), black);
    for (const dx of [-0.28, 0.28]) solid.add(post(0.55, 0.11).translate(x + dx, y, z), ochre);
  }
  const y = deckHeight(6.7);
  for (const z of [-0.45, 0.45]) solid.add(post(1.15, 0.17).translate(6.7, y, z), ochre);
  solid.add(rod([6.7, y + 0.7, -0.85], [6.7, y + 0.7, 0.85], 0.12, 14), ochre);
  return solid.build();
}

const bowLine = (): Point[] => follow(1.62, 0.2, 0.8, 12);
const tyrePlaces = (): Point[] => [4, 8, 12, 16].map((i) => follow(0.86, 0.17)[i]!);
/** Three places on the bow fender, and both chains of every tyre. */
export const FENDER_TOPS: readonly Point[] = [
  ...[3, 12, 21].map((i): Point => [bowLine()[i]![0], bowLine()[i]![1] + 0.26, bowLine()[i]![2]]),
  ...tyrePlaces().flatMap(([x, , z]) => [1, -1].flatMap((side) => [-0.096, 0.096].map((dx): Point => [x + dx, deckHeight(x) + 0.74, (z - 0.02) * side]))),
];

/** The big rubber bow fender and tyres in chains along the sides. */
export function fenders(): BufferGeometry {
  const solid = new Solid();
  const bow = bowLine();
  solid.add(cable(bow, 0.27, 90, 14), finish.rubber);
  // Straps around it.
  for (let i = 1; i < bow.length - 1; i += 3) {
    const [a, b] = [bow[i - 1]!, bow[i + 1]!];
    const along = Math.atan2(b[2] - a[2], b[0] - a[0]);
    const strap = turned([[-0.045, 0.28], [0.045, 0.28]], 14).rotateZ(-Math.PI / 2).rotateY(-along);
    solid.add(strap.translate(...bow[i]!), finish.darkSteel);
  }
  const tyre = () => mergeGeometries([turned([[-0.13, 0.24], [-0.15, 0.4], [-0.1, 0.5], [0.1, 0.5], [0.15, 0.4], [0.13, 0.24], [-0.13, 0.24]], 22).rotateX(Math.PI / 2)]);
  for (const point of tyrePlaces()) {
    for (const side of [1, -1]) {
      const [x, y, z] = point;
      solid.add(tyre().translate(x, y - 0.12, z * side), finish.rubber);
      for (const dx of [-0.16, 0.16]) solid.add(rod([x + dx, y + 0.3, z * side], [x + dx * 0.6, deckHeight(x) + 0.75, (z - 0.02) * side], 0.02, 5), finish.darkSteel);
    }
  }
  return solid.build();
}

/** The opening in the deck that the engine is lowered through. The deckhouse stands over it. */
export const HOLD = { x0: -1.1, x1: 3.5, half: 1.35 } as const;

function hold(solid: Solid): void {
  const { x0, x1, half } = HOLD;
  const middle = (x0 + x1) / 2;
  const y = deckHeight(0) + 0.1;
  const inside = finish.painted('#5c6663', 0.7);
  const wall = (corners: [Point, Point, Point, Point]) => solid.add(panel(corners, 0.01), inside);
  // A frame around it covers the edge of the plates.
  for (const z of [-half - 0.2, half + 0.2]) solid.add(box(x1 - x0 + 0.9, 0.22, 0.5, 0.03).translate(middle, y, z), deckPaint);
  for (const x of [x0 - 0.2, x1 + 0.2]) solid.add(box(0.5, 0.22, half * 2 + 0.5, 0.03).translate(x, y, 0), deckPaint);
  const low = 0.75;
  wall([[x0, low, -half], [x1, low, -half], [x1, y, -half], [x0, y, -half]]);
  wall([[x1, low, half], [x0, low, half], [x0, y, half], [x1, y, half]]);
  wall([[x0, low, half], [x0, low, -half], [x0, y, -half], [x0, y, half]]);
  wall([[x1, low, -half], [x1, low, half], [x1, y, half], [x1, y, -half]]);
  wall([[x0, low, half], [x1, low, half], [x1, low, -half], [x0, low, -half]]);
  for (const z of [-0.5, 0.5]) solid.add(bar(x1 - x0 - 0.4, 0.3, 0.2).translate(middle, low + 0.15, z), finish.darkSteel);
}

/** A six-cylinder marine diesel, two metres of it below the deck. */
export function engine(): BufferGeometry {
  const green = finish.painted('#3f6b5a', 0.25);
  const solid = new Solid();
  const at = (piece: BufferGeometry, x: number, y: number, z = 0) => piece.translate(1.1 + x, 1.2 + y, z);
  solid.add(at(box(3.1, 0.75, 1.1, 0.06), 0, 0.35), green).add(at(box(2.9, 0.55, 0.8, 0.06), 0, 0.95), green);
  for (let i = 0; i < 6; i += 1) {
    const x = -1.2 + i * 0.48;
    solid.add(at(box(0.42, 0.34, 0.74, 0.05), x, 1.38), finish.painted('#d8d6cc', 0.3));
    for (const z of [-0.24, 0.24]) solid.add(at(turned([[0, 0.05], [0.09, 0.05], [0.09, 0]], 6), x, 1.55, z), finish.steel);
    solid.add(pipe([[1.1 + x, 2.6, 0.36], [1.1 + x, 2.6, 0.62], [1.1 + x, 2.42, 0.62]], 0.05, 0.1), finish.darkSteel);
    solid.add(at(box(0.3, 0.3, 0.03, 0.01), x, 0.42, -0.56), finish.darkSteel).add(at(box(0.3, 0.3, 0.03, 0.01), x, 0.42, 0.56), finish.darkSteel);
  }
  solid.add(rod([-0.4, 2.36, 0.62], [2.5, 2.36, 0.62], 0.13, 14), finish.darkSteel);
  solid.add(turned([[-0.12, 0], [-0.12, 0.52], [0.12, 0.52], [0.12, 0]], 26).rotateZ(-Math.PI / 2).translate(-0.6, 1.72, 0), finish.steel);
  solid.add(turned([[-0.25, 0.1], [-0.2, 0.3], [0.1, 0.34], [0.2, 0.2], [0.25, 0.2]], 20).rotateZ(-Math.PI / 2).translate(2.85, 2.35, 0.5), finish.bronze);
  solid.add(rod([-0.72, 1.72, 0], [-1, 1.72, 0], 0.12, 12), finish.steel);
  for (const [x, z] of [[-0.2, -0.45], [0.35, -0.45], [0.9, -0.45]] as const) solid.add(turned([[0, 0.1], [0.36, 0.1], [0.4, 0.05], [0.4, 0]], 14).translate(1.1 + x, 2.0, z), finish.painted('#b4551f', 0.2));
  return solid.build();
}

/** The towing winch, with its drum of rope, and the bow that keeps the rope off the deck. */
export function winch(): BufferGeometry {
  const solid = new Solid();
  const x = -3.35;
  const y = deckHeight(x) + 0.08;
  solid.add(box(1.5, 0.12, 2.1, 0.03).translate(x, y + 0.06, 0), black);
  solid.add(turned([[-0.62, 0.3], [0.62, 0.3]], 24).rotateX(Math.PI / 2).translate(x, y + 0.72, 0), finish.steel);
  // The rope, wound turn beside turn.
  for (let i = 0; i < 13; i += 1) solid.add(turned([[-0.045, 0.4], [-0.025, 0.44], [0.025, 0.44], [0.045, 0.4]], 22).rotateX(Math.PI / 2).translate(x, y + 0.72, -0.56 + i * 0.093), finish.rope);
  for (const z of [-0.66, 0.66]) solid.add(turned([[-0.04, 0.05], [-0.04, 0.62], [0.04, 0.62], [0.04, 0.05]], 28).rotateX(Math.PI / 2).translate(x, y + 0.72, z), ochre);
  for (const z of [-0.85, 0.85]) solid.add(panel([[x - 0.45, y + 0.1, z], [x + 0.45, y + 0.1, z], [x + 0.18, y + 0.95, z], [x - 0.18, y + 0.95, z]], 0.07), black).add(panel([[x + 0.45, y + 0.1, z], [x - 0.45, y + 0.1, z], [x - 0.18, y + 0.95, z], [x + 0.18, y + 0.95, z]], 0.07), black);
  solid.add(box(0.7, 0.6, 0.45, 0.05).translate(x, y + 0.55, 1.15), finish.painted('#3f6b5a', 0.3));
  solid.add(pipe([[-5.1, deckHeight(-5.1), -1.5], [-5.1, deckHeight(-5.1) + 1.25, -1.1], [-5.1, deckHeight(-5.1) + 1.25, 1.1], [-5.1, deckHeight(-5.1), 1.5]], 0.09, 0.5, 10), ochre);
  return solid.build();
}

const ROOF = BRIDGE.head + 0.16;
export const MAST = { x: 1.05, foot: ROOF, top: ROOF + 3.3 } as const;

export function mast(): BufferGeometry {
  const { x, top } = MAST;
  const solid = new Solid();
  solid.add(turned([[ROOF, 0.11], [top, 0.055], [top, 0]], 14).translate(x, 0, 0), ochre);
  for (const z of [-0.7, 0.7]) solid.add(rod([x - 0.65, ROOF, z], [x, ROOF + 2, 0], 0.045), ochre);
  solid.add(box(0.9, 0.06, 0.7, 0.02).translate(x + 0.42, ROOF + 1.45, 0), ochre);
  solid.add(rod([x + 0.8, ROOF + 1.45, 0], [x, ROOF + 0.75, 0], 0.035), ochre);
  solid.add(rod([x, ROOF + 2.45, -1.05], [x, ROOF + 2.45, 1.05], 0.035), ochre);
  for (const z of [-1, -0.7]) solid.add(rod([x, ROOF + 2.45, z], [x, ROOF + 3.9 + z * 0.3, z], 0.012, 5), black);
  for (let y = 0.4; y < 2.3; y += 0.3) solid.add(rod([x - 0.14, ROOF + y, -0.16], [x - 0.14, ROOF + y, 0.16], 0.014, 5), ochre);
  return solid.build();
}

export function radar(): BufferGeometry {
  const { x } = MAST;
  const y = ROOF + 1.48;
  return new Solid()
    .add(turned([[0, 0.2], [0.24, 0.17], [0.3, 0.09], [0.38, 0.07], [0.38, 0]], 18).translate(x + 0.5, y, 0), white)
    .add(box(0.13, 0.15, 1.75, 0.04).rotateY(0.6).translate(x + 0.5, y + 0.45, 0), white)
    .add(turned([[0, 0.02], [0, 0.18], [0.12, 0.2], [0.26, 0.13], [0.3, 0]], 18).translate(x, MAST.top + 0.02, 0), white)
    .build();
}

const side = BRIDGE.half + 0.42;
/** Port is red and starboard green, as on every ship. Starboard is +z. */
export const LAMPS = [
  { at: [BRIDGE.x1 - 0.75, BRIDGE.head + 0.36, -side], colour: '#ff3a24' },
  { at: [BRIDGE.x1 - 0.75, BRIDGE.head + 0.36, side], colour: '#35ff8a' },
  { at: [MAST.x + 0.16, ROOF + 2.1, 0], colour: '#fff3da' },
  { at: [MAST.x + 0.16, ROOF + 2.85, 0], colour: '#fff3da' },
  { at: [HOUSE.x0 - 0.3, HOUSE.top + 1.05, -1.5], colour: '#ffe0ac' },
  { at: [HOUSE.x0 - 0.3, HOUSE.top + 1.05, 1.5], colour: '#ffe0ac' },
  { at: [-1.75, HOUSE.top - 0.4, 0], colour: '#ffd092' },
] as const satisfies { at: Point; colour: string }[];

/** On top of every lamp. */
export const LAMP_TOPS: readonly Point[] = LAMPS.map(({ at: [x, y, z] }, i): Point => (i === 4 || i === 5 ? [x + 0.14, y + 0.14, z] : [x, y + 0.13, z]));

export function lamps(): BufferGeometry {
  const solid = new Solid();
  LAMPS.forEach(({ at: [x, y, z], colour }, i) => {
    if (i < 2) solid.add(box(0.4, 0.34, 0.06, 0.02).translate(x - 0.02, y, z - Math.sign(z) * 0.12), black);
    if (i === 4 || i === 5) {
      solid.add(box(0.14, 0.3, 0.44, 0.03).rotateZ(-0.35).translate(x + 0.12, y, z), finish.darkSteel);
      solid.add(rod([x + 0.16, HOUSE.top + 0.1, z], [x + 0.16, y, z], 0.03), white);
    } else {
      solid.add(turned([[-0.12, 0], [-0.12, 0.09], [-0.08, 0.075], [0.08, 0.075], [0.1, 0.1], [0.14, 0]], 12).translate(x, y, z), black);
      solid.add(turned([[-0.08, 0.08], [0.08, 0.08]], 12).translate(x, y, z), finish.painted(colour, 0));
    }
  });
  return solid.build();
}
