import type { Key, Picture, Press, Sheet } from './picture';
import { cornersOf } from './picture';
import { boundsOf } from './flat';
import type { P2 } from './flat';
import styles from './Play.module.css';

export type Place = (point: P2, z: number) => P2;
const path = (points: readonly P2[]): string => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

/** What can be pressed, over the picture of it. So the same thing works by touch, by mouse, by keyboard and with a screen reader, and without 3D. */
export function Keys({ keys, place, disabled, onPress }: { keys: readonly Key[]; place: Place; disabled: boolean; onPress: (press: Press) => void }) {
  return keys.map(({ name, press, points, z, label, pressed, rim }) => {
    const corners = points.map((point) => place(point, z));
    const [left, top, right, low] = boundsOf(corners);
    const inside = ([x, y]: P2): P2 => [((x - left) / (right - left)) * 100, ((y - top) / (low - top)) * 100];
    return (
      <button
        key={name}
        type="button"
        className={styles.key}
        style={{ left: `${left}%`, top: `${top}%`, width: `${right - left}%`, height: `${low - top}%`, clipPath: rim ? undefined : `polygon(${corners.map(inside).map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join(',')})` }}
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={() => onPress(press)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon className={styles.area} points={path(corners.map(inside))} />
          {rim && <polygon className={styles.rim} points={path(rim.map((point) => inside(place(point, z))))} />}
        </svg>
      </button>
    );
  });
}

/** The same picture without 3D. */
export function Drawing({ picture: { frame, hole, board, shelves, crate, grid, ribs, sheets, chalk }, place }: { picture: Picture; place: Place }) {
  const block = ([left, low, right, high]: readonly [number, number, number, number], z: number) => path(([[left, low], [right, low], [right, high], [left, high]] as const).map((point) => place(point, z)));
  const line = (from: P2, to: P2, z: number, className: string | undefined, key: string) => {
    const [[x1, y1], [x2, y2]] = [place(from, z), place(to, z)];
    return <line key={key} className={className} x1={x1} y1={y1} x2={x2} y2={y2} />;
  };
  const drawn = (sheet: Sheet) => {
    const [x, y, z] = sheet.at;
    const [cos, sin] = [Math.cos(sheet.turn), Math.sin(sheet.turn)];
    const own = ([px, py]: P2): P2 => [x + px * cos - py * sin, y + px * sin + py * cos];
    return (
      <g key={sheet.key}>
        <polygon className={styles[sheet.coat]} points={path(cornersOf(sheet).map((point) => place(point, z)))} />
        {sheet.lines.map(([from, to], i) => line(own(from), own(to), z, styles.groove, `${i}`))}
        {sheet.marks.map((mark, i) => (mark.kind === 'line' ? line(own(mark.from), own(mark.to), z, styles.mark, `mark ${i}`) : <Dot key={`mark ${i}`} at={place(own(mark.at), z)} />))}
      </g>
    );
  };
  const behind = (sheet: Sheet) => sheet.at[2] > 1.2;
  return (
    <svg className={styles.drawing} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon className={styles.hull} points={block([frame[0] - 9, frame[1], frame[2] + 9, frame[3]], 0)} />
      {hole && <polygon className={styles.hole} points={path(hole.map((point) => place(point, 0)))} />}
      {ribs.map(({ from, to, z }, i) => line(from, to, z, styles.rib, `rib ${i}`))}
      {board && <polygon className={styles.board} points={block(board, 0.34)} />}
      {grid.map(({ from, to, z, heavy }, i) => line(from, to, z, heavy ? styles.heavy : styles.line, `grid ${i}`))}
      {shelves.map(([left, right, y], i) => line([left, y], [right, y], 0.6, styles.shelf, `shelf ${i}`))}
      {sheets.filter((sheet) => !behind(sheet)).map(drawn)}
      {sheets.filter(behind).map(drawn)}
      {crate && <polygon className={styles.crate} points={block(crate, 1.6)} />}
      {chalk.map((mark, i) => {
        if (mark.kind === 'line') return line(mark.from, mark.to, mark.z, styles.chalk, `chalk ${i}`);
        return mark.kind === 'text' ? null : <Dot key={`chalk ${i}`} at={place(mark.at, mark.z)} />;
      })}
    </svg>
  );
}
/** A line of no length with round ends stays round, however the drawing is stretched. */
const Dot = ({ at: [x, y] }: { at: P2 }) => <line className={styles.dot} x1={x} y1={y} x2={x + 0.01} y2={y} />;

/** Numbers of the drawing, which must not be stretched with it. */
export const Numbers = ({ chalk, place }: { chalk: Picture['chalk']; place: Place }) => chalk.map((mark, i) => {
  if (mark.kind !== 'text') return null;
  const [left, top] = place(mark.at, mark.z);
  return <span key={i} className={styles.number} style={{ left: `${left}%`, top: `${top}%` }} aria-hidden="true">{mark.text}</span>;
});
