import type { KeyboardEvent, PointerEvent } from 'react';
import { useWords } from '../language/useLanguage';
import { WORDS } from './words';
import styles from './NumberLine.module.css';

interface Props {
  min: number;
  max: number;
  /** Where the marker stands. */
  value?: number | null;
  /** Makes the marker movable, by touch and with the arrow keys. */
  onChange?: (value: number) => void;
  /** The marker stops only at every so many. */
  snap?: number;
  /** Distance between the small marks, and between the numbers. Left out: what fits on a phone. */
  marks?: number;
  labels?: number;
  /** Hides the number on the marker, when finding it is the task. */
  hideValue?: boolean;
  label?: string;
}

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

const stepFor = (length: number, most: number): number => STEPS.find((step) => length / step <= most) ?? length;

export function marksBetween(min: number, max: number, step: number): number[] {
  const first = Math.ceil(min / step) * step;
  return Array.from({ length: Math.max(0, Math.floor((max - first) / step) + 1) }, (_, i) => first + i * step);
}

export function NumberLine({ min, max, value = null, onChange, snap = 1, marks, labels, hideValue = false, label }: Props) {
  const t = useWords(WORDS);
  const length = max - min;
  const at = (n: number): string => `${((n - min) / length) * 100}%`;
  const numbers = marksBetween(min, max, labels ?? stepFor(length, 10));
  const small = marksBetween(min, max, marks ?? stepFor(length, 40)).filter((n) => !numbers.includes(n));

  const move = (n: number) => {
    const next = Math.min(max, Math.max(min, Math.round(n / snap) * snap));
    if (next !== value) onChange?.(next);
  };
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const track = event.currentTarget.firstElementChild!.getBoundingClientRect();
    move(min + ((event.clientX - track.left) / track.width) * length);
  };
  const press = (event: KeyboardEvent) => {
    const now = value ?? min;
    const to = {
      ArrowRight: now + snap, ArrowUp: now + snap, ArrowLeft: now - snap, ArrowDown: now - snap,
      PageUp: now + 10 * snap, PageDown: now - 10 * snap, Home: min, End: max,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    move(to);
  };

  // With the number hidden, a screen reader says what the eye sees: which half the marker is in. The presses can be counted from an end.
  const part = value === null ? 0 : (value - min) / length;
  const seen = part === 0 ? min : part < 0.5 ? min + length / 4 : part === 0.5 ? min + length / 2 : part < 1 ? max - length / 4 : max;
  const seenText = part === 0 ? `${min}` : part < 0.5 ? t.inFirstHalf(min) : part === 0.5 ? t.inMiddle : part < 1 ? t.inLastHalf(max) : `${max}`;

  const slider = onChange && {
    role: 'slider',
    tabIndex: 0,
    'aria-valuemin': min,
    'aria-valuemax': max,
    'aria-valuenow': hideValue ? seen : value ?? min,
    'aria-valuetext': value === null ? t.notChosen : hideValue ? seenText : undefined,
    onKeyDown: press,
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture?.(event.pointerId);
      point(event);
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (event.buttons > 0) point(event);
    },
  };

  return (
    <div className={`${styles.line} ${onChange ? styles.slider : ''}`} role="img" aria-label={label ?? t.line} {...slider}>
      <div className={styles.track}>
        <div className={styles.rail} />
        {small.map((n) => <span key={n} className={styles.tick} style={{ left: at(n) }} />)}
        {numbers.map((n) => (
          <span key={n}>
            <span className={`${styles.tick} ${styles.labelled}`} style={{ left: at(n) }} />
            <span className={styles.label} style={{ left: at(n) }}>{n}</span>
          </span>
        ))}
        {value !== null && (
          <span className={styles.marker} style={{ left: at(value) }}>
            <b>{hideValue ? '?' : value}</b>
          </span>
        )}
      </div>
    </div>
  );
}
