import { useId } from 'react';
import { cornersOf, differing, draw, GROUND, LEFT, linesOf, RIGHT, TOP, trianglesOf } from './drawing';
import type { Stack } from './drawing';
import { seenFrom, SIDE } from './rules';
import type { Side } from './rules';
import styles from './Sketch.module.css';

/** The net of triangles on paper: half the width of a container from the corner, and half its height. */
const [ACROSS, DOWN] = [Math.cos(Math.PI / 6) * 20, 10];
export const onPaper = ([u, v]: readonly [number, number]): string => `${(u * ACROSS).toFixed(2)} ${(v * DOWN).toFixed(2)}`;

const SHADE: Readonly<Record<number, string | undefined>> = { [GROUND]: styles.ground, [TOP]: styles.top, [LEFT]: styles.left, [RIGHT]: styles.right };

/** Slanted strokes over what differs, which are seen without colour too. */
function Hatch({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="5" height="5" className={styles.wrong} />
        <line x1="1" y1="0" x2="1" y2="5" className={styles.stroke} />
      </pattern>
    </defs>
  );
}

/** The ink of a stack, seen from the corner. For use inside a `<svg>`. */
export function Ink({ stack, high, ground = true }: { stack: Stack; high?: number; ground?: boolean }) {
  const drawing = draw(stack, high);
  return (
    <>
      {trianglesOf(drawing).filter(({ seen }) => ground || seen !== GROUND).map((triangle) => (
        <path key={`${triangle.column} ${triangle.v}`} className={SHADE[triangle.seen]} d={`M${cornersOf(triangle).map(onPaper).join('L')}Z`} />
      ))}
      {linesOf(drawing).filter((line) => ground || !line.ground).map(({ from, to, ground: bare }) => (
        <path key={`${from} ${to}`} className={bare ? styles.thin : styles.ink} d={`M${onPaper(from)}L${onPaper(to)}`} />
      ))}
    </>
  );
}

/** A stack drawn from the corner. What `built` looks like is laid over it, and where it differs is hatched. */
export function Sketch({ stack, built, says }: { stack: Stack; built?: Stack | null; says: string }) {
  const id = useId();
  const high = Math.max(1, ...stack.heights, ...(built?.heights ?? []));
  const box = [-stack.deep * ACROSS - 2, -2 * (high - 0.5) * DOWN, (stack.wide + stack.deep) * ACROSS + 4, (stack.wide + stack.deep + 2 * high - 1) * DOWN + 2];
  return (
    <svg className={styles.sketch} viewBox={box.join(' ')} role="img" aria-label={says}>
      <Hatch id={id} />
      <Ink stack={stack} high={high} />
      {built && differing(draw(stack, high), draw(built, high)).map((triangle) => (
        <path key={`${triangle.column} ${triangle.v}`} fill={`url(#${id})`} d={`M${cornersOf(triangle).map(onPaper).join('L')}Z`} />
      ))}
    </svg>
  );
}

/** A stack drawn straight from one side, or from above with the front at the bottom. */
export function Elevation({ stack, side, built, says }: { stack: Stack; side: Side; built?: Stack | null; says: string }) {
  const id = useId();
  const wanted = seenFrom(stack, side);
  const given = built ? seenFrom(built, side) : null;
  const cells = Array.from({ length: SIDE * SIDE }, (_, i) => {
    const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
    const there = (seen: readonly number[]): boolean => (side === 'above' ? seen[i] === 1 : seen[x]! >= SIDE - y);
    return { x: x * 20, y: y * 20, there: there(wanted), wrong: given !== null && there(given) !== there(wanted) };
  });
  const shade = side === 'above' ? styles.top : side === 'front' ? styles.left : styles.right;
  return (
    <svg className={styles.sketch} viewBox="-3 -3 66 66" role="img" aria-label={says}>
      <Hatch id={id} />
      {side === 'above' && cells.map(({ x, y }) => <rect key={`${x} ${y}`} className={`${styles.ground} ${styles.thin}`} x={x} y={y} width="20" height="20" />)}
      {cells.filter(({ there }) => there).map(({ x, y }) => <rect key={`${x} ${y}`} className={`${shade} ${styles.ink}`} x={x} y={y} width="20" height="20" />)}
      {cells.filter(({ wrong }) => wrong).map(({ x, y }) => <rect key={`wrong ${x} ${y}`} fill={`url(#${id})`} x={x} y={y} width="20" height="20" />)}
      {side !== 'above' && <path className={styles.ink} d="M-2 60H62" />}
    </svg>
  );
}
