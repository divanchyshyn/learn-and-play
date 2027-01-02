import { boundsOf, coverOf, quartersIn } from './flat';
import type { P2 } from './flat';

/** The steel plates that fill a hole, with their corners on the grid. */
const SHAPES = {
  square: [[0, 0], [1, 0], [1, 1], [0, 1]],
  'big-square': [[0, 0], [2, 0], [2, 2], [0, 2]],
  bar: [[0, 0], [2, 0], [2, 1], [0, 1]],
  'long-bar': [[0, 0], [3, 0], [3, 1], [0, 1]],
  corner: [[0, 0], [1, 0], [0, 1]],
  'big-corner': [[0, 0], [2, 0], [0, 2]],
  roof: [[0, 0], [2, 0], [1, 1]],
  slant: [[0, 0], [1, 0], [2, 1], [1, 1]],
  ramp: [[0, 0], [2, 0], [1, 1], [0, 1]],
  boat: [[1, 0], [2, 0], [3, 1], [0, 1]],
} as const satisfies Record<string, readonly P2[]>;
export type PieceId = keyof typeof SHAPES;
export const PIECES = Object.keys(SHAPES) as PieceId[];

/** Quarter turns clockwise, after it has been flipped from left to right. */
export interface Way {
  turn: number;
  flip: boolean;
}
export const PLAIN: Way = { turn: 0, flip: false };

/** A plate as it lies now: its corners from (0, 0), and what it covers, square by square. */
export interface Form {
  points: readonly P2[];
  wide: number;
  high: number;
  cells: readonly (readonly [x: number, y: number, mask: number])[];
  /** The same for two ways that look the same. */
  key: string;
}

const made = new Map<string, Form>();
export function formOf(id: PieceId, { turn, flip }: Way): Form {
  const name = `${id} ${turn} ${flip}`;
  const known = made.get(name);
  if (known) return known;
  let points: P2[] = SHAPES[id].map(([x, y]) => [flip ? -x : x, y]);
  for (let i = 0; i < turn; i += 1) points = points.map(([x, y]) => [y, -x]);
  // Still anticlockwise.
  if (flip) points.reverse();
  const [left, low, right, top] = boundsOf(points);
  points = points.map(([x, y]) => [x - left, y - low]);
  const [wide, high] = [right - left, top - low];
  const cover = coverOf(points, wide, high);
  const cells = cover.cells.flatMap((mask, i) => (mask ? [[i % wide, Math.floor(i / wide), mask] as const] : []));
  const form = { points, wide, high, cells, key: `${wide}:${cover.cells.join()}` };
  made.set(name, form);
  return form;
}

const WAYS: readonly Way[] = [false, true].flatMap((flip) => [0, 1, 2, 3].map((turn) => ({ turn, flip })));
/** Every way a plate can lie that looks different. */
export const waysOf = (() => {
  const known = new Map<PieceId, readonly Way[]>();
  return (id: PieceId): readonly Way[] => {
    let ways = known.get(id);
    if (!ways) known.set(id, ways = [...new Map(WAYS.toReversed().map((way) => [formOf(id, way).key, way])).values()]);
    return ways;
  };
})();
/** It looks another way in a mirror, however it is turned. */
export const isHanded = (id: PieceId): boolean => !WAYS.slice(0, 4).some((way) => formOf(id, way).key === formOf(id, { turn: 0, flip: true }).key);
/** In squares. */
export const weightOf = (id: PieceId): number => formOf(id, PLAIN).cells.reduce((sum, [, , mask]) => sum + quartersIn(mask), 0) / 4;

/** A quarter turn clockwise, and as in a mirror, both as they are seen now. */
export const turnOn = ({ turn, flip }: Way): Way => ({ turn: (turn + 1) % 4, flip });
export const flipOver = ({ turn, flip }: Way): Way => ({ turn: (4 - turn) % 4, flip: !flip });
