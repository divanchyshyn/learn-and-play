import { angleOfHour, angleOfMinute, at, FIGURES, FIVES } from './face';
import type { Face } from './face';
import styles from './Play.module.css';

const wedge = (from: number, to: number, r: number): string => {
  const [a, b] = [at(from, r), at(to, r)];
  return `M0 0L${a[0]} ${a[1]}A${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${b[0]} ${b[1]}Z`;
};

/** A clock face drawn flat around the origin: on the plate that helps, and in place of the scene without 3D. */
export function ClockFace({ face, radius }: { face: Face; radius: number }) {
  const r = radius;
  const line = (angle: number, from: number, to: number, className: string | undefined, key?: number) => {
    const [a, b] = [at(angle, from), at(angle, to)];
    return <line key={key} className={className} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
  };
  const figure = (angle: number, far: number, text: number, size: number, className: string | undefined) => {
    const [x, y] = at(angle, far);
    return <text key={`${text} ${far}`} className={className} x={x} y={y} fontSize={size} textAnchor="middle" dominantBaseline="central">{text}</text>;
  };
  // With the minutes written at the rim, the rest moves in to make room.
  const shrink = face.rim?.length ? 0.84 : 1;
  return (
    <g>
      <circle className={styles.dial} r={r} />
      {face.shade && <path className={styles.shade} d={wedge(angleOfMinute(face.shade[0]), angleOfMinute(face.shade[1]), r * 0.96)} />}
      {face.sector !== undefined && <path className={styles.sector} d={wedge(angleOfHour(face.sector * 60), angleOfHour((face.sector + 1) * 60), r * FIGURES.hours)} />}
      {FIVES.map((minute) => line(angleOfMinute(minute), r * 0.93 * shrink, r * 0.99 * shrink, styles.mark, minute))}
      {FIVES.map((_, i) => {
        const hour = i || 12;
        const angle = angleOfHour(i * 60);
        const [x, y] = at(angle, r * FIGURES.hours * shrink);
        return (
          <g key={i}>
            {face.lit === hour && <circle className={styles.litSpot} cx={x} cy={y} r={r * 0.15} />}
            {figure(angle, r * FIGURES.hours * shrink, hour, r * 0.2, styles.figure)}
            {face.inner && figure(angle, r * FIGURES.inner * shrink, i + 12 || 24, r * 0.12, styles.innerFigure)}
          </g>
        );
      })}
      {face.rim?.map((minute) => figure(angleOfMinute(minute), r * FIGURES.rim, minute, r * 0.13, styles.rimFigure))}
      {face.hour !== undefined && line(angleOfHour(face.hour), -r * 0.08, r * 0.5, styles.hourHand)}
      {face.minute !== undefined && line(angleOfMinute(face.minute), -r * 0.1, r * 0.82, styles.minuteHand)}
      <circle className={styles.pin} r={r * 0.06} />
    </g>
  );
}
