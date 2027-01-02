/**
 * The drawing of a stack, seen from the corner where x and z are largest, as plain numbers. A drawing is made only from a stack,
 * so the two can never disagree, and two stacks have the same drawing exactly when every triangle in it is the same.
 *
 * The paper has a net of triangles. Its points are at `u` to the right and `v` down, and the corner of the ground at the back is
 * (0, 0). One container along x goes to (u + 1, v + 1), along z to (u − 1, v + 1), and up to (u, v − 2). Every side of a container is two triangles.
 * A triangle is known by its column, from u to u + 1, and by the v of its middle.
 */

/** Containers on squares. `heights` has one number for each square, row by row from the back, and from the left in each. */
export interface Stack {
  wide: number;
  deep: number;
  heights: readonly number[];
}

/** What is seen in a triangle. `LEFT` is the side that faces +z, and `RIGHT` the one that faces +x. */
export const NOTHING = 0;
export const GROUND = 1;
export const TOP = 2;
export const LEFT = 3;
export const RIGHT = 4;

export interface Drawing {
  wide: number;
  deep: number;
  /** Room for stacks this high. */
  high: number;
  /** One for each triangle, column by column. */
  seen: Uint8Array;
  /** Which container is seen there: the square and the height as `square * 16 + height`. The ground has height 15. */
  owner: Int16Array;
}

const rowsOf = (wide: number, deep: number, high: number): number => wide + deep + 2 * high + 1;
const at = ({ wide, deep, high }: Pick<Drawing, 'wide' | 'deep' | 'high'>, column: number, v: number): number =>
  (column + deep) * rowsOf(wide, deep, high) + v + 2 * high;

export function draw({ wide, deep, heights }: Stack, high = 3): Drawing {
  const size = (wide + deep) * rowsOf(wide, deep, high);
  const drawing: Drawing = { wide, deep, high, seen: new Uint8Array(size), owner: new Int16Array(size).fill(-1) };
  const { seen, owner } = drawing;
  const put = (column: number, v: number, what: number, who: number): void => {
    const i = at(drawing, column, v);
    seen[i] = what;
    owner[i] = who;
  };
  // What is nearer covers what is behind it: further along x or z, or higher up.
  for (let near = 0; near <= wide + deep + high; near += 1) {
    for (let z = Math.max(0, near - wide + 1 - high); z < deep; z += 1) {
      for (let x = 0; x < wide; x += 1) {
        const y = near - x - z;
        const square = z * wide + x;
        const height = heights[square]!;
        const u = x - z;
        if (y === 0) {
          const v = x + z + 1;
          put(u - 1, v, GROUND, square * 16 + 15);
          put(u, v, GROUND, square * 16 + 15);
        }
        if (y < 0 || y >= height) continue;
        const v = x + z - 2 * y;
        const who = square * 16 + y;
        put(u - 1, v - 1, TOP, who);
        put(u, v - 1, TOP, who);
        put(u - 1, v, LEFT, who);
        put(u - 1, v + 1, LEFT, who);
        put(u, v, RIGHT, who);
        put(u, v + 1, RIGHT, who);
      }
    }
  }
  return drawing;
}

export function sameDrawing(a: Drawing, b: Drawing): boolean {
  for (let i = 0; i < a.seen.length; i += 1) if (a.seen[i] !== b.seen[i]) return false;
  return true;
}

/** For each square, how many of the two triangles of what is uppermost there can be seen: the ground, or the top of its containers. */
export function seenFromAbove({ heights }: Stack, { seen, owner }: Drawing): number[] {
  const counts = heights.map(() => 0);
  for (let i = 0; i < seen.length; i += 1) {
    if (seen[i] === TOP || seen[i] === GROUND) {
      const square = owner[i]! >> 4;
      const y = owner[i]! & 15;
      if (y === 15 || y === heights[square]! - 1) counts[square]! += 1;
    }
  }
  return counts;
}

/** Containers of which nothing at all can be seen. */
export function hiddenIn({ heights }: Stack, { owner }: Drawing): number {
  const shown = new Set<number>();
  for (const who of owner) if (who >= 0 && (who & 15) !== 15) shown.add(who);
  return heights.reduce((sum, height) => sum + height, 0) - shown.size;
}

export interface Line {
  from: readonly [u: number, v: number];
  to: readonly [u: number, v: number];
  /** Between two squares of bare ground. */
  ground: boolean;
}

/** Every line of it: where two triangles meet that are not the same side of a container. */
export function linesOf(drawing: Drawing): Line[] {
  const { wide, deep, high, seen } = drawing;
  const lines: Line[] = [];
  const what = (column: number, v: number): number =>
    column < -deep || column >= wide || v < -2 * high || v > wide + deep ? NOTHING : seen[at(drawing, column, v)]!;
  const add = (a: number, b: number, whole: boolean, from: Line['from'], to: Line['to']): void => {
    if (a === b && (a === NOTHING || whole)) return;
    lines.push({ from, to, ground: a <= GROUND && b <= GROUND });
  };
  for (let column = -deep - 1; column < wide; column += 1) {
    for (let v = -2 * high - 1; v <= wide + deep; v += 1) {
      const here = what(column, v);
      const below = what(column, v + 1);
      if (((v - column) & 1) === 0) {
        add(here, what(column + 1, v), here === TOP || here === GROUND, [column + 1, v - 1], [column + 1, v + 1]);
        add(here, below, here === RIGHT, [column, v], [column + 1, v + 1]);
      } else add(here, below, here === LEFT, [column, v + 1], [column + 1, v]);
    }
  }
  return lines;
}

export interface Triangle {
  column: number;
  v: number;
  seen: number;
}

/** Every triangle where something is seen. */
export function trianglesOf(drawing: Drawing): Triangle[] {
  const found: Triangle[] = [];
  for (let column = -drawing.deep; column < drawing.wide; column += 1) {
    for (let v = -2 * drawing.high; v <= drawing.wide + drawing.deep; v += 1) {
      const seen = drawing.seen[at(drawing, column, v)]!;
      if (seen !== NOTHING) found.push({ column, v, seen });
    }
  }
  return found;
}

/** Where the two differ. */
export function differing(a: Drawing, b: Drawing): Triangle[] {
  const others = new Set(trianglesOf(b).map(({ column, v, seen }) => `${column} ${v} ${seen}`));
  const mine = new Set(trianglesOf(a).map(({ column, v, seen }) => `${column} ${v} ${seen}`));
  const all = [...trianglesOf(a).filter((t) => !others.has(`${t.column} ${t.v} ${t.seen}`)), ...trianglesOf(b).filter((t) => !mine.has(`${t.column} ${t.v} ${t.seen}`))];
  return all.filter((t, i) => all.findIndex(({ column, v }) => column === t.column && v === t.v) === i);
}

/** The three corners of a triangle. */
export function cornersOf({ column, v }: Triangle): (readonly [u: number, v: number])[] {
  return ((v - column) & 1) === 0
    ? [[column, v], [column + 1, v - 1], [column + 1, v + 1]]
    : [[column, v - 1], [column, v + 1], [column + 1, v]];
}
