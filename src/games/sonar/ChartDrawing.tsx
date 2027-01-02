import { placeOf, spotAt } from './rules';
import type { Kind, Mark } from './rules';
import type { ChartProps } from './Scene';
import { letter } from './words';
import styles from './Play.module.css';

function Drawn({ mark, kind, size }: { mark: Mark; kind: Kind; size: number }) {
  const wide = kind === 'axes' ? 0.4 : 1;
  switch (mark.mark) {
    case 'column': return <rect className={styles.lit} x={placeOf(kind, { x: mark.at, y: 0 }).x - wide / 2} y={0} width={wide} height={size} />;
    case 'row': return <rect className={styles.lit} x={0} y={size - placeOf(kind, { x: 0, y: mark.at }).y - wide / 2} width={size} height={wide} />;
    case 'square': return <rect className={styles.lit} x={mark.at.x} y={size - 1 - mark.at.y} width={1} height={1} />;
    case 'way': return <line className={mark.own ? styles.own : styles.way} x1={mark.from.x} y1={size - mark.from.y} x2={mark.to.x} y2={size - mark.to.y} markerEnd="url(#sonar-arrow)" />;
    case 'count': return <text className={styles.count} x={mark.at.x} y={size - mark.at.y}>{mark.count}</text>;
  }
}

/** The chart drawn flat, for devices without 3D. It is pressed in the same way. */
export function ChartDrawing({ task, boat, marker, marks, prints, onSpot, compass }: ChartProps) {
  const { kind, size, pings } = task;
  const lines = Array.from({ length: size + 1 }, (_, i) => i);
  const middle = size / 2;
  const press = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const all = size + 1.2;
    const spot = spotAt(task, { x: ((event.clientX - box.left) / box.width) * all - 0.6, y: size + 0.6 - ((event.clientY - box.top) / box.height) * all });
    if (spot) onSpot(spot);
  };
  const edge: readonly (readonly [string, number, number])[] =
    kind === 'grid' ? lines.slice(1).flatMap((i) => [[letter(i - 1), i - 0.5, size + 0.32], [String(i), -0.32, size - i + 0.5]] as const)
    : kind === 'axes' ? lines.flatMap((i) => [[String(i), i, size + 0.34], ...(i > 0 ? [[String(i), -0.34, size - i] as const] : [])] as const)
    : kind === 'steps' ? [[compass.north, middle, -0.3], [compass.south, middle, size + 0.32], [compass.west, -0.32, middle], [compass.east, size + 0.32, middle]]
    : [];
  const chosen = marker && placeOf(kind, marker);
  return (
    <div className={styles.flat}>
      <svg className={styles.chart} viewBox={`-0.6 -0.6 ${size + 1.2} ${size + 1.2}`} onClick={press} aria-hidden="true">
        <marker id="sonar-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" /></marker>
        <rect className={styles.paper} x={-0.6} y={-0.6} width={size + 1.2} height={size + 1.2} />
        {marks.map((mark, i) => mark.mark !== 'way' && mark.mark !== 'count' && <Drawn key={i} mark={mark} kind={kind} size={size} />)}
        {lines.map((i) => <path key={i} className={styles.grid} d={`M${i} 0V${size}M0 ${i}H${size}`} />)}
        {edge.map(([words, x, y]) => <text key={`${x} ${y}`} className={styles.edge} x={x} y={y}>{words}</text>)}
        {prints.map(({ at, wreck }) => <rect key={`${at.x} ${at.y}`} className={wreck ? styles.wreck : styles.sand} x={at.x - 0.32} y={size - at.y - 0.32} width={0.64} height={0.64} />)}
        {pings.map(({ at, away }) => (
          <g key={`${at.x} ${at.y}`}>
            <circle className={styles.buoy} cx={at.x + 0.5} cy={size - at.y - 0.5} r={0.4} />
            <text className={styles.edge} x={at.x + 0.5} y={size - at.y - 0.5}>{away}</text>
          </g>
        ))}
        {marks.map((mark, i) => (mark.mark === 'way' || mark.mark === 'count') && <Drawn key={i} mark={mark} kind={kind} size={size} />)}
        <path className={styles.boat} d="M-0.34 -0.16H0.1L0.38 0L0.1 0.16H-0.34z" transform={`translate(${boat.x} ${size - boat.y})`} />
        {chosen && <circle className={styles.sight} cx={chosen.x} cy={size - chosen.y} r={0.4} />}
      </svg>
    </div>
  );
}
