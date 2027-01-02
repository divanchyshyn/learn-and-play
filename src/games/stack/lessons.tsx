import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { HIGH as TALL, Plate, WIDE } from '../../teach';
import type { OwnLesson } from '../TaskPanel';
import { SHOW_SECONDS } from '../tries';
import type { Stack } from './drawing';
import { filled, layersOf, orderOf, seenFrom, SIDE, volumeOf } from './rules';
import type { Side, Size, Task } from './rules';
import type { Said } from './words';
import styles from './lessons.module.css';

/** One moment of a picture: what is filled, and what is written. As data, so that a test can prove that the help does not hold the answer. */
export interface Moment {
  plans: readonly Plan[];
  line: string;
}
/** Squares seen from above: in the corner view of the drawing, or straight down as rows. */
export interface Plan {
  shape: 'corner' | 'rows';
  wide: number;
  deep: number;
  full: readonly boolean[];
  /** Written in the squares. */
  numbers?: readonly (number | null)[];
  /** Written along the front or the right side, from left to right as seen from there. */
  along?: { side: 'front' | 'right'; heights: readonly number[] };
  /** Written below it. */
  name?: string;
}
export interface Pictures {
  help: Moment & { says: string };
  show: { moments: readonly Moment[]; says: string };
}

const layerPlan = ({ wide, deep, heights }: Stack, layer: number, name?: string): Plan => ({ shape: 'corner', wide, deep, full: heights.map((height) => height > layer), name });
const numbered = ({ wide, deep, heights }: Stack): Plan => ({ shape: 'corner', wide, deep, full: heights.map((height) => height > 0), numbers: heights.map((height) => height || null) });
const rowsPlan = ({ long, wide }: Size): Plan => ({ shape: 'rows', wide: long, deep: wide, full: filled({ long, wide, high: 1 }, long * wide).heights.map(() => true) });

function viewsHelp({ stack, given }: Extract<Task, { kind: 'views' }>, t: Said): Moment {
  const side: Side = given.find((one) => one !== 'above') ?? 'above';
  const footprint = given.includes('above') ? stack.heights.map((height) => height > 0) : stack.heights.map(() => false);
  return { plans: [{ shape: 'corner', wide: SIDE, deep: SIDE, full: footprint, ...(side !== 'above' && { along: { side, heights: seenFrom(stack, side) } }) }], line: t.heightsFrom(side) };
}

/** The pictures of a task. The help leaves the last step: putting the rest on top, or adding the layers. */
export function picturesOf(task: Task, t: Said): Pictures {
  switch (task.kind) {
    case 'build': {
      const flat = Math.max(...task.stack.heights) === 1;
      const lowest = layerPlan(task.stack, 0);
      // When there is nothing on top, the lowest layer would be all of it.
      const last = orderOf(task.stack).at(-1);
      const plan = flat ? { ...lowest, full: lowest.full.map((full, i) => full && i !== last) } : lowest;
      return {
        help: { plans: [plan], line: t.lowest(!flat), says: t.lowest(!flat) },
        show: { moments: [{ plans: [lowest], line: t.lowest(true) }, ...(flat ? [] : [{ plans: [numbered(task.stack)], line: t.thenUp }])], says: flat ? t.lowest(true) : `${t.lowest(true)}. ${t.thenUp}.` },
      };
    }
    case 'cubes': {
      const layers = layersOf(task.stack);
      const names = t.layerNames(layers.length);
      const plans = layers.map((_, i) => layerPlan(task.stack, i, names[i]));
      const sum = layers.join(' + ');
      const whole = layers.length > 1 ? `${sum} = ${layers.reduce((all, n) => all + n, 0)}` : sum;
      return {
        help: { plans, line: t.addLayers, says: t.addLayers },
        show: { moments: [...layers.map((_, i) => ({ plans, line: layers.slice(0, i + 1).join(' + ') })), { plans, line: whole }], says: t.spoken(`${whole}.`) },
      };
    }
    case 'views': {
      const help = viewsHelp(task, t);
      return { help: { ...help, says: `${help.line}.` }, show: { moments: [help, { plans: [numbered(task.stack)], line: t.couldStand }], says: `${t.couldStand}.` } };
    }
    case 'volume': {
      const { long, wide, high } = task.size;
      const plan = rowsPlan(task.size);
      const layer = `${wide} × ${long} = ${wide * long}`;
      const all = `${high} × ${wide * long} = ${volumeOf(task.size)}`;
      return {
        help: { plans: [plan], line: t.oneLayer(wide, long), says: `${t.oneLayer(wide, long)}.` },
        show: {
          moments: [{ plans: [plan], line: t.oneLayer(wide, long) }, { plans: [plan], line: layer }, ...(high > 1 ? [{ plans: Array.from({ length: high }, () => plan), line: all }] : [])],
          says: t.spoken(high > 1 ? `${layer}. ${all}.` : `${layer}.`),
        },
      };
    }
  }
}

function Drawn({ plan, left, room }: { plan: Plan; left: number; room: number }) {
  const { shape, wide, deep, full, numbers, along, name } = plan;
  const space = TALL - (name ? 20 : 4);
  const corner = shape === 'corner';
  // A square in the corner view is about three times as wide as it is high above the one behind it.
  const unit = corner ? Math.min(space / ((wide + deep) * 0.5), room / ((wide + deep) * 0.9), 30) : Math.min(space / deep, room / wide, 22);
  const [middle, top] = [left + room / 2, 2];
  const place = (x: number, z: number): readonly [number, number] => (corner
    ? [middle + (x - z) * 0.866 * unit, top + (x + z) * 0.5 * unit]
    : [middle + (x - wide / 2) * unit, (TALL - deep * unit) / 2 + z * unit]);
  const text = (x: number, z: number, value: number, inside = false) => {
    const [cx, cy] = place(x, z);
    return <text key={`${x} ${z}`} className={inside ? styles.inside : styles.number} x={cx} y={cy + 5}>{value}</text>;
  };
  return (
    <>
      {full.map((is, i) => {
        const [x, z] = [i % wide, Math.floor(i / wide)];
        const corners = [place(x, z), place(x + 1, z), place(x + 1, z + 1), place(x, z + 1)];
        return <path key={i} className={is ? styles.full : styles.open} d={`M${corners.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}Z`} />;
      })}
      {numbers?.map((value, i) => value !== null && text((i % wide) + 0.5, Math.floor(i / wide) + 0.5, value, true))}
      {along?.heights.map((value, i) => (along.side === 'front' ? text(i + 0.5, deep + 0.45, value) : text(wide + 0.45, deep - i - 0.5, value)))}
      {name && <text className={styles.name} x={middle} y={TALL - 3}>{name}</text>}
    </>
  );
}

const Plans = ({ plans }: { plans: readonly Plan[] }): ReactNode => plans.map((plan, i) => <Drawn key={i} plan={plan} left={(WIDE / plans.length) * i} room={WIDE / plans.length} />);

/** One moment after the other, and then it stays. */
function Shown({ moments, says }: Pictures['show']) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (at >= moments.length - 1) return;
    const timer = setTimeout(() => setAt(at + 1), (SHOW_SECONDS * 1000) / moments.length);
    return () => clearTimeout(timer);
  }, [at, moments.length]);
  const now = moments[Math.min(at, moments.length - 1)]!;
  return <Plate says={says} line={now.line}><Plans plans={now.plans} /></Plate>;
}

export function lessonFor(task: Task, t: Said): OwnLesson {
  const { help, show } = picturesOf(task, t);
  return {
    help: { picture: <Plate says={help.says} line={help.line}><Plans plans={help.plans} /></Plate>, says: help.says },
    show: { picture: <Shown {...show} />, says: show.says },
  };
}
