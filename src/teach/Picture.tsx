import { memo, useEffect, useState } from 'react';
import { HIGH, WIDE } from './lesson';
import type { Lesson, Mark } from './lesson';
import styles from './Picture.module.css';

function Drawn({ mark }: { mark: Mark }) {
  switch (mark.kind) {
    case 'text':
      return <text className={`${styles.words} ${styles[mark.tone]}`} x={mark.x} y={mark.y} textAnchor={mark.side}>{mark.text}</text>;
    case 'line':
      return <line className={mark.heavy ? styles.heavy : styles.grid} x1={mark.x} y1={mark.y} x2={mark.toX} y2={mark.toY} />;
    case 'jump': {
      const { x, toX, y, high, look } = mark;
      const head = toX > x ? -1 : 1;
      return (
        <g className={styles.jump}>
          <path className={look === 'open' ? styles.still : undefined} d={`M${x} ${y}C${x} ${y - high * 1.33} ${toX} ${y - high * 1.33} ${toX} ${y}`} />
          <path d={`M${toX + head * 6} ${y - 6}L${toX} ${y}L${toX - head * 4} ${y - 7}`} />
        </g>
      );
    }
    default: {
      const look = mark.look === 'marked' ? 'full' : mark.look;
      const className = `${styles[look]} ${styles[mark.tone]} ${look === 'open' && mark.kind === 'box' ? styles.opening : ''}`;
      const [x, y, w, h] = mark.kind === 'dot' ? [mark.x - mark.r, mark.y - mark.r, 2 * mark.r, 2 * mark.r] : [mark.x, mark.y, mark.w, mark.h];
      // The edge of an empty place lies inside it, so that it is covered when the place is filled.
      const edge = look === 'open' ? 0.75 : 0;
      return (
        <>
          {mark.kind === 'dot' ? <circle className={className} cx={mark.x} cy={mark.y} r={mark.r} /> : <rect className={className} x={x + edge} y={y + edge} width={w - 2 * edge} height={h - 2 * edge} rx={1.5} />}
          {(mark.look === 'gone' || mark.look === 'marked') && <line className={styles.strike} x1={x + w * 0.1} y1={y + h * 0.9} x2={x + w * 0.9} y2={y + h * 0.1} />}
        </>
      );
    }
  }
}

const Marks = memo(({ marks }: { marks: readonly Mark[] }) => marks.map((mark, i) => <Drawn key={i} mark={mark} />));

/** Which step is shown now. They come one after the other until all are there, and then it stays. */
function useStep(count: number, seconds: number): number {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= count - 1) return;
    const timer = setTimeout(() => setStep(step + 1), (seconds * 1000) / count);
    return () => clearTimeout(timer);
  }, [step, count, seconds]);
  return Math.min(step, count - 1);
}

/** The plate itself: what is printed, and one line under it. Games with pictures of their own use it too, so that all look alike. */
export function Plate({ says, line, children }: { /** What it shows, for a screen reader. */ says: string; line?: string; children: React.ReactNode }) {
  return (
    <div className={styles.plate} role="img" aria-label={says}>
      <svg className={styles.drawing} viewBox={`0 0 ${WIDE} ${HIGH}`} aria-hidden="true">{children}</svg>
      <span className={styles.line} aria-hidden="true">{line}</span>
    </div>
  );
}

function Help({ lesson: { help } }: { lesson: Lesson }) {
  return <Plate says={help.says} line={help.line}><Marks marks={help.marks} /></Plate>;
}

function Show({ lesson: { show }, seconds }: { lesson: Lesson; seconds: number }) {
  const step = useStep(show.steps.length, seconds);
  return (
    <Plate says={show.says} line={show.steps[step]!.line}>
      {show.steps.slice(0, step + 1).map(({ marks }, i) => <g key={i} className={styles.step}><Marks marks={marks} /></g>)}
    </Plate>
  );
}

/** A lesson as a picture. `help` leaves the last step to the player, `show` does it all in `seconds`. */
export function Picture({ lesson, form, seconds = 5 }: { lesson: Lesson; form: 'help' | 'show'; seconds?: number }) {
  return form === 'help' ? <Help lesson={lesson} /> : <Show lesson={lesson} seconds={seconds} />;
}
