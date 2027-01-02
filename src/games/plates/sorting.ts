import type { Rng } from '../../maths';
import { areaOf, middleOf, movedBy, rectangle, splitBy, turnedBy } from './flat';
import type { Cut, P2 } from './flat';

/** What to put in the crate. */
export type Rule = 'round' | 'three' | 'square' | 'rectangle' | 'four' | 'five' | 'six' | 'eight' | 'equal-four' | 'equal-three' | 'square-three' | 'square-corners' | 'halves' | 'quarters';

/** A plate to be sorted: at most 1 from its middle, and turned as it hangs. */
export interface Sorted {
  points: readonly P2[];
  /** Where its corners are. A round edge has none. */
  corners: readonly P2[];
  /** The pieces a welding line cuts it into. Left out when it is whole. */
  pieces?: readonly (readonly P2[])[];
  fits: boolean;
}

const regular = (count: number, radius = 1): P2[] => Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * Math.PI * 2 + Math.PI / 2 - Math.PI / count;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
});
const ROUND = 48;
const arc = (from: number, to: number, high = 1): P2[] => Array.from({ length: ROUND + 1 }, (_, i) => {
  const angle = from + ((to - from) * i) / ROUND;
  return [Math.cos(angle), Math.sin(angle) * high];
});

interface Raw {
  points: P2[];
  /** Left out: every point is a corner. */
  corners?: P2[];
}
/** Every sort of plate, in a size and with proportions of its own. Two that are not the same can always be told apart. */
const SORTS = {
  circle: () => ({ points: arc(0, 2 * Math.PI).slice(1), corners: [] }),
  oval: (rng) => ({ points: arc(0, 2 * Math.PI, 0.5 + 0.15 * rng.next()).slice(1), corners: [] }),
  halfRound: () => ({ points: arc(0, Math.PI), corners: [[1, 0], [-1, 0]] }),
  even: () => ({ points: regular(3) }),
  tent: (rng) => ({ points: [[-0.7, 0], [0.7, 0], [0, 1.5 + 0.5 * rng.next()]] }),
  right: (rng) => ({ points: [[0, 0], [1.1 + 0.7 * rng.next(), 0], [0, 1]] }),
  tall: (rng) => ({ points: [[-0.6, 0], [0.6, 0], [0, 1.8 + 0.3 * rng.next()]] }),
  thin: (rng) => ({ points: [[-1, 0], [1, 0.1], [0.7 - rng.next(), 0.5]] }),
  square: () => ({ points: rectangle(1, 1) }),
  rectangle: (rng) => ({ points: rectangle(1.5 + rng.next(), 1) }),
  strip: (rng) => ({ points: rectangle(3 + rng.next(), 1) }),
  rhombus: (rng) => {
    const half = (26 + 7 * rng.next()) * (Math.PI / 180);
    return { points: [[Math.cos(half), 0], [0, Math.sin(half)], [-Math.cos(half), 0], [0, -Math.sin(half)]] };
  },
  slanted: (rng) => {
    const lean = 0.45 + 0.35 * rng.next();
    return { points: [[0, 0], [1.9, 0], [1.9 + lean, 1], [lean, 1]] };
  },
  boat: (rng) => ({ points: [[0, 0], [2, 0], [1.6 - 0.15 * rng.next(), 1], [0.35 + 0.15 * rng.next(), 1]] }),
  kite: (rng) => ({ points: [[0, -1.3 - 0.3 * rng.next()], [0.75, 0], [0, 0.6], [-0.75, 0]] }),
  five: () => ({ points: regular(5) }),
  house: (rng) => ({ points: [[-0.7, 0], [0.7, 0], [0.7, 0.9], [0, 1.4 + 0.3 * rng.next()], [-0.7, 0.9]] }),
  cutCorner: (rng) => {
    const cut = 0.5 + 0.15 * rng.next();
    return { points: [[0, 0], [1.5, 0], [1.5, 1.2 - cut], [1.5 - cut, 1.2], [0, 1.2]] };
  },
  six: () => ({ points: regular(6) }),
  longSix: (rng) => {
    const long = 0.7 + 0.3 * rng.next();
    return { points: [[-long, -0.6], [long, -0.6], [long + 0.5, 0], [long, 0.6], [-long, 0.6], [-long - 0.5, 0]] };
  },
  bent: () => ({ points: [[0, 0], [1.6, 0], [1.6, 0.7], [0.7, 0.7], [0.7, 1.6], [0, 1.6]] }),
  eight: () => ({ points: regular(8) }),
  tee: (rng) => {
    const foot = 0.7 + 0.5 * rng.next();
    return { points: [[-0.9, 0], [-0.9, -0.65], [-0.33, -0.65], [-0.33, -0.65 - foot], [0.33, -0.65 - foot], [0.33, -0.65], [0.9, -0.65], [0.9, 0]] };
  },
} as const satisfies Record<string, (rng: Rng) => Raw>;
type Sort = keyof typeof SORTS;

/** Which sorts fit, and which are likely to be taken for them. */
const MIXES: Readonly<Record<Exclude<Rule, 'halves' | 'quarters'>, readonly [fit: readonly Sort[], other: readonly Sort[]]>> = {
  round: [['circle', 'oval'], ['halfRound', 'eight', 'square', 'six', 'five', 'tent', 'rhombus']],
  three: [['even', 'right', 'tent', 'thin'], ['halfRound', 'boat', 'kite', 'house', 'square', 'rhombus', 'cutCorner']],
  square: [['square'], ['rectangle', 'rhombus', 'boat', 'even', 'circle', 'five', 'slanted']],
  // A square is a rectangle too, so there is none of them among these.
  rectangle: [['rectangle', 'strip'], ['slanted', 'boat', 'rhombus', 'right', 'longSix', 'oval', 'kite']],
  four: [['square', 'rectangle', 'rhombus', 'slanted', 'boat', 'kite'], ['even', 'right', 'five', 'six', 'circle', 'halfRound', 'house']],
  five: [['five', 'house', 'cutCorner'], ['six', 'square', 'boat', 'eight', 'even', 'longSix', 'kite']],
  six: [['six', 'longSix', 'bent'], ['five', 'eight', 'house', 'rectangle', 'cutCorner', 'circle', 'rhombus']],
  eight: [['eight', 'tee'], ['six', 'bent', 'five', 'longSix', 'circle', 'house', 'rectangle']],
  'equal-three': [['even'], ['tall', 'right', 'thin', 'square', 'rhombus', 'kite']],
  'square-three': [['right'], ['even', 'tall', 'thin', 'rectangle', 'square', 'boat', 'slanted']],
  'square-corners': [['square', 'rectangle', 'strip'], ['rhombus', 'slanted', 'boat', 'right', 'cutCorner', 'house', 'kite']],
  'equal-four': [['square', 'rhombus'], ['rectangle', 'slanted', 'kite', 'boat', 'even', 'five', 'six']],
};

/** In the middle, turned, and `size` at most from there. */
function hung({ points, corners }: Raw, tilt: number, size: number): { points: P2[]; corners: P2[]; place: (points: readonly P2[]) => P2[] } {
  const [x, y] = middleOf(points);
  const scale = size / Math.max(...points.map(([px, py]) => Math.hypot(px - x, py - y)));
  const place = (some: readonly P2[]): P2[] => turnedBy(movedBy(some, -x, -y).map(([px, py]) => [px * scale, py * scale]), tilt);
  const all = place(points);
  return { points: all, corners: corners ? place(corners) : all, place };
}

/** How many fit, and how many there are in all. Blindly it is one of at least 15 ways, also for one who knows how many to take. */
const counts = (rng: Rng, grown: number): readonly [fit: number, all: number] => {
  const all = 6 + Math.round(grown * 2);
  return [rng.int(2, all > 6 ? 4 : 3), all];
};

/** `sizes` and `tilts` make each of them another one than the plate beside it. */
function spread<T>(rng: Rng, from: readonly T[], count: number): T[] {
  const all: T[] = [];
  while (all.length < count) all.push(...rng.shuffle(from));
  return all.slice(0, count);
}

export type Tilt = 'little' | 'corner' | 'any';
const tiltOf = (rng: Rng, tilt: Tilt): number => {
  const side = rng.chance(0.5) ? 1 : -1;
  return tilt === 'little' ? side * 0.16 * rng.next() : tilt === 'corner' ? side * (Math.PI / 4 + 0.3 * (rng.next() - 0.5)) : rng.next() * 2 * Math.PI;
};

export function sortShapes(rule: Exclude<Rule, 'halves' | 'quarters'>, tilt: Tilt, grown: number, rng: Rng): Sorted[] {
  const [fit, all] = counts(rng, grown);
  const [right, wrong] = MIXES[rule];
  const make = (sort: Sort, i: number, fits: boolean): Sorted => {
    const { points, corners } = hung(SORTS[sort](rng), tiltOf(rng, tilt), 1 - 0.13 * (i % 3) - 0.05 * rng.next());
    return { points, corners, fits };
  };
  return rng.shuffle([...spread(rng, right, fit).map((sort, i) => make(sort, i, true)), ...spread(rng, wrong, all - fit).map((sort, i) => make(sort, i, false))]);
}

const { PI } = Math;
/** Plates with lines across them: what they are, and where they are cut, measured in the shape as `SORTS` makes it. */
type Lined = (rng: Rng) => { raw: Raw; cuts: readonly Cut[] };
const flat = (wide: number, high: number): Raw => ({ points: rectangle(wide, high) });
const disc = (): Raw => SORTS.circle();
const across = (...at: readonly number[]): Cut[] => at.map((x) => [[x, 0], PI / 2]);
const cross = (x: number, y: number, angle = 0): Cut[] => [[[x, y], angle], [[x, y], angle + PI / 2]];

const HALF: readonly [readonly Lined[], readonly Lined[]] = [[
  () => ({ raw: flat(1.3, 1.3), cuts: across(0) }),
  () => ({ raw: flat(1.3, 1.3), cuts: [[[0, 0], PI / 4]] }),
  () => ({ raw: flat(1.8, 1), cuts: across(0) }),
  () => ({ raw: flat(1.8, 1), cuts: [[[0, 0], Math.atan2(1, 1.8)]] }),
  () => ({ raw: disc(), cuts: across(0) }),
  () => ({ raw: { points: regular(3) }, cuts: across(0) }),
  () => ({ raw: { points: regular(6) }, cuts: across(0) }),
  () => ({ raw: flat(1.8, 1), cuts: [[[0, 0], 1]] }),
], [
  (rng) => ({ raw: flat(1.3, 1.3), cuts: across(0.2 + 0.1 * rng.next()) }),
  (rng) => ({ raw: flat(1.8, 1), cuts: across(0.3 + 0.12 * rng.next()) }),
  (rng) => ({ raw: disc(), cuts: across(0.3 + 0.12 * rng.next()) }),
  () => ({ raw: { points: [[-1, 0], [1, 0], [0, 1.6]] }, cuts: [[[0, 0.8], 0]] }),
  () => ({ raw: flat(1.3, 1.3), cuts: [[[0.65, 0], PI * 0.75]] }),
  () => ({ raw: { points: regular(6) }, cuts: [[[0, 0.43], 0]] }),
]];
const QUARTER: readonly [readonly Lined[], readonly Lined[]] = [[
  () => ({ raw: flat(1.3, 1.3), cuts: cross(0, 0) }),
  () => ({ raw: flat(1.3, 1.3), cuts: cross(0, 0, PI / 4) }),
  () => ({ raw: flat(1.8, 1), cuts: cross(0, 0) }),
  () => ({ raw: flat(1.8, 1), cuts: across(-0.45, 0, 0.45) }),
  () => ({ raw: disc(), cuts: cross(0, 0) }),
], [
  () => ({ raw: flat(1.3, 1.3), cuts: cross(0.25, 0.15) }),
  () => ({ raw: flat(1.8, 1), cuts: across(-0.6, 0, 0.6) }),
  // As wide as each other, and still not as large.
  () => ({ raw: disc(), cuts: across(-0.5, 0, 0.5) }),
  () => ({ raw: disc(), cuts: cross(0.3, 0.2) }),
  () => ({ raw: flat(1.8, 1), cuts: cross(0.35, 0) }),
  () => ({ raw: { points: regular(3) }, cuts: [[[0, -0.5], PI / 2], [[0, -0.25], 0]] }),
]];

export function sortDivided(rule: 'halves' | 'quarters', grown: number, rng: Rng): Sorted[] {
  const [fit, all] = counts(rng, grown);
  const [right, wrong] = rule === 'halves' ? HALF : QUARTER;
  const make = (lined: Lined, i: number, fits: boolean): Sorted => {
    const { raw, cuts } = lined(rng);
    // Upright or lying, and a little turned.
    const { points, corners, place } = hung(raw, tiltOf(rng, 'little') + rng.int(0, 1) * (PI / 2), 1 - 0.1 * (i % 2) - 0.05 * rng.next());
    const pieces = cuts.reduce<P2[][]>((some, cut) => some.flatMap((piece) => splitBy(piece, cut)), [raw.points]).map(place);
    return { points, corners, pieces, fits };
  };
  return rng.shuffle([...spread(rng, right, fit).map((lined, i) => make(lined, i, true)), ...spread(rng, wrong, all - fit).map((lined, i) => make(lined, i, false))]);
}

// What is true of a plate, worked out from its corners and its pieces alone.

export function sidesOf({ corners }: Sorted): number[] {
  return corners.map(([x, y], i) => Math.hypot(corners[(i + 1) % corners.length]![0] - x, corners[(i + 1) % corners.length]![1] - y));
}
export const isSquareCorner = (corners: readonly P2[], i: number): boolean => {
  const [[ax, ay], [x, y], [bx, by]] = [corners.at(i - 1)!, corners[i]!, corners[(i + 1) % corners.length]!];
  return Math.abs((ax - x) * (bx - x) + (ay - y) * (by - y)) < 0.02 * Math.hypot(ax - x, ay - y) * Math.hypot(bx - x, by - y);
};
/** How large each piece is, of 1. */
export const sharesOf = ({ points, pieces = [points] }: Sorted): number[] => pieces.map((piece) => Math.abs(areaOf(piece) / areaOf(points)));

export function isFit(rule: Rule, plate: Sorted): boolean {
  const { corners } = plate;
  const sides = sidesOf(plate);
  const equal = Math.max(...sides) / Math.min(...sides) < 1.01;
  const upright = corners.length === 4 && corners.every((_, i) => isSquareCorner(corners, i));
  switch (rule) {
    case 'round': return corners.length === 0;
    case 'three': return corners.length === 3;
    case 'four': return corners.length === 4;
    case 'five': return corners.length === 5;
    case 'six': return corners.length === 6;
    case 'eight': return corners.length === 8;
    case 'equal-three': return corners.length === 3 && equal;
    case 'square-three': return corners.length === 3 && corners.some((_, i) => isSquareCorner(corners, i));
    case 'square-corners': return corners.length > 0 && corners.every((_, i) => isSquareCorner(corners, i));
    case 'square': return upright && equal;
    case 'rectangle': return upright;
    case 'equal-four': return corners.length === 4 && equal;
    default: {
      const shares = sharesOf(plate);
      return shares.length === (rule === 'halves' ? 2 : 4) && Math.max(...shares) / Math.min(...shares) < 1.01;
    }
  }
}
