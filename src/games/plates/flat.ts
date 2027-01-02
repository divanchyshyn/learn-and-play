/** Flat shapes, as plain numbers: polygons, and what they cover of a grid of squares. x is to the right and y is up. */

export type P2 = readonly [x: number, y: number];

export const areaOf = (points: readonly P2[]): number => {
  let twice = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [[ax, ay], [bx, by]] = [points[i]!, points[(i + 1) % points.length]!];
    twice += ax * by - bx * ay;
  }
  return twice / 2;
};

export const middleOf = (points: readonly P2[]): P2 => {
  let [x, y, twice] = [0, 0, 0];
  for (let i = 0; i < points.length; i += 1) {
    const [[ax, ay], [bx, by]] = [points[i]!, points[(i + 1) % points.length]!];
    const cross = ax * by - bx * ay;
    twice += cross;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  }
  return [x / (3 * twice), y / (3 * twice)];
};

/** The smallest upright rectangle around them. */
export const boundsOf = (points: readonly P2[]): readonly [left: number, low: number, right: number, high: number] => {
  let [left, low, right, high] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return [left, low, right, high];
};

/** Turned anticlockwise around the origin, and then moved. */
export const turnedBy = (points: readonly P2[], angle: number, [dx, dy]: P2 = [0, 0]): P2[] => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return points.map(([x, y]) => [x * cos - y * sin + dx, x * sin + y * cos + dy]);
};
export const movedBy = (points: readonly P2[], dx: number, dy: number): P2[] => points.map(([x, y]) => [x + dx, y + dy]);
export const rectangle = (wide: number, high: number): P2[] => [[-wide / 2, -high / 2], [wide / 2, -high / 2], [wide / 2, high / 2], [-wide / 2, high / 2]];

/** Where a straight line goes through: a point on it, and its direction. */
export type Cut = readonly [at: P2, angle: number];

/** A shape without hollows, in two along a line. What is to the left of its direction comes first. */
export function splitBy(points: readonly P2[], [[px, py], angle]: Cut): P2[][] {
  const [nx, ny] = [-Math.sin(angle), Math.cos(angle)];
  const sides: [P2[], P2[]] = [[], []];
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i]!, points[(i + 1) % points.length]!];
    const [da, db] = [(a[0] - px) * nx + (a[1] - py) * ny, (b[0] - px) * nx + (b[1] - py) * ny];
    if (da > -1e-9) sides[0].push(a);
    if (da < 1e-9) sides[1].push(a);
    if (Math.abs(da) > 1e-9 && Math.abs(db) > 1e-9 && da * db < 0) {
      const t = da / (da - db);
      const between: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      sides[0].push(between);
      sides[1].push(between);
    }
  }
  return sides.filter((side) => side.length > 2 && Math.abs(areaOf(side)) > 1e-6);
}

// The grid. Each square is made of four triangles that meet in its middle, so that squares and half-squares can be counted exactly.

const [NORTH, EAST, SOUTH, WEST] = [1, 2, 4, 8] as const;
export const FULL = NORTH | EAST | SOUTH | WEST;
/** Half a square, named by the corner it fills. */
export const HALVES = [NORTH | WEST, NORTH | EAST, SOUTH | EAST, SOUTH | WEST] as const;
/** The middle of each of the four, in the order of their bits. */
const QUARTERS = [[0.5, 5 / 6], [5 / 6, 0.5], [0.5, 1 / 6], [1 / 6, 0.5]] as const;
/** Anticlockwise, from the middle of the square. */
const SIDES: readonly (readonly [P2, P2])[] = [[[1, 1], [0, 1]], [[1, 0], [1, 1]], [[0, 0], [1, 0]], [[0, 1], [0, 0]]];

export const turnedMask = (mask: number): number => ((mask << 1) | (mask >> 3)) & FULL;
export const mirroredMask = (mask: number, upright: boolean): number => (upright
  ? (mask & (NORTH | SOUTH)) | (mask & EAST ? WEST : 0) | (mask & WEST ? EAST : 0)
  : (mask & (EAST | WEST)) | (mask & NORTH ? SOUTH : 0) | (mask & SOUTH ? NORTH : 0));
export const quartersIn = (mask: number): number => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1) + (mask >> 3);

/** What is covered of a grid: one mask for each square, row by row from below. */
export interface Cover {
  wide: number;
  high: number;
  cells: readonly number[];
}
export const cellAt = ({ wide, high, cells }: Cover, x: number, y: number): number => (x < 0 || y < 0 || x >= wide || y >= high ? 0 : cells[y * wide + x]!);
/** In squares. */
export const sizeOf = ({ cells }: Cover): number => cells.reduce((sum, mask) => sum + quartersIn(mask), 0) / 4;

const inside = (points: readonly P2[], x: number, y: number): boolean => {
  let is = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [[ax, ay], [bx, by]] = [points[i]!, points[j]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) is = !is;
  }
  return is;
};

/** What a polygon with its corners on the grid covers. */
export function coverOf(points: readonly P2[], wide: number, high: number): Cover {
  return { wide, high, cells: Array.from({ length: wide * high }, (_, i) => QUARTERS.reduce((mask, [dx, dy], k) => (inside(points, (i % wide) + dx, Math.floor(i / wide) + dy) ? mask | (1 << k) : mask), 0)) };
}

/** The edges around what is covered, as closed lines without needless corners. Null when two parts only meet in a point. */
export function edgesOf(cover: Cover): P2[][] | null {
  const key = ([x, y]: P2): number => Math.round(x * 2) * 1000 + Math.round(y * 2);
  const edges = new Map<number, P2[]>();
  const point = new Map<number, P2>();
  const add = (from: P2, to: P2) => {
    const [a, b] = [key(from), key(to)];
    point.set(a, from).set(b, to);
    // The same edge the other way is between two that are covered.
    const back = edges.get(b)?.findIndex((end) => key(end) === a) ?? -1;
    if (back >= 0) edges.get(b)!.splice(back, 1);
    else edges.set(a, [...(edges.get(a) ?? []), to]);
  };
  cover.cells.forEach((mask, i) => {
    const [x, y] = [i % cover.wide, Math.floor(i / cover.wide)];
    SIDES.forEach(([from, to], k) => {
      if (!(mask & (1 << k))) return;
      const [a, b, middle]: P2[] = [[x + from[0], y + from[1]], [x + to[0], y + to[1]], [x + 0.5, y + 0.5]];
      add(middle!, a!);
      add(a!, b!);
      add(b!, middle!);
    });
  });
  const loops: P2[][] = [];
  for (const [start, ends] of edges) {
    if (ends.length > 1) return null;
    if (ends.length === 0) continue;
    const loop: P2[] = [];
    let at = start;
    do {
      loop.push(point.get(at)!);
      const next = edges.get(at)!;
      if (next.length !== 1) return null;
      at = key(next.pop()!);
    } while (at !== start);
    loops.push(loop.filter(([x, y], i) => {
      const [[ax, ay], [bx, by]] = [loop.at(i - 1)!, loop[(i + 1) % loop.length]!];
      return Math.abs((x - ax) * (by - y) - (bx - x) * (y - ay)) > 1e-9;
    }));
  }
  return loops;
}
