import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { KeyboardEvent as Press, PointerEvent } from 'react';
import { useWords } from '../language/useLanguage';
import { play } from '../ui';
import type { Helm } from '../vehicles/contract';
import { WORDS } from './words';
import styles from './Driving.module.css';

/** The throttle stays where it is put. From the bottom of the lever to the top. */
export const GEARS = [
  { id: 'back', power: -1 },
  { id: 'stop', power: 0 },
  { id: 'slow', power: 0.45 },
  { id: 'full', power: 1 },
] as const;
export const STOP = 1;

const LEFT = ['ArrowLeft', 'a', 'A'];
const RIGHT = ['ArrowRight', 'd', 'D'];
const UP = ['ArrowUp', 'w', 'W'];
const DOWN = ['ArrowDown', 's', 'S'];
const HIGHER = ['e', 'E'];
const LOWER = ['q', 'Q'];

interface Props {
  gear: number;
  onGear: (gear: number) => void;
  /** Called with every small movement, so it must not draw the page again. */
  onTurn: (turn: Helm['turn']) => void;
  /** The lever for up and down, for vehicles that have one. */
  onLift?: (lift: number) => void;
  /** What that lever changes. */
  lever?: 'height' | 'depth';
}

/** A rudder for the left thumb, which goes back to the middle by itself, and a throttle for the right one. The arrow keys do the same.
 * What can go up and down has one more lever, which goes back to level by itself: E and Q. */
export function Controls({ gear, onGear, onTurn, onLift, lever = 'height' }: Props) {
  const t = useWords(WORDS);
  const [turn, setTurn] = useState(0);
  const [lift, setLift] = useState(0);
  const held = useRef(new Set<string>());

  const steer = (to: number) => {
    setTurn(to);
    onTurn(to);
  };
  const raise = (to: number) => {
    setLift(to);
    onLift?.(to);
  };
  const shift = (to: number) => {
    const next = Math.max(0, Math.min(GEARS.length - 1, to));
    if (next === gear) return;
    play('click');
    onGear(next);
  };
  const holds = (keys: readonly string[]): number => Number(keys.some((key) => held.current.has(key)));
  const steerByKeys = () => steer(holds(RIGHT) - holds(LEFT));
  const raiseByKeys = () => raise(holds(HIGHER) - holds(LOWER));

  const down = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (LEFT.includes(event.key) || RIGHT.includes(event.key)) {
      event.preventDefault();
      if (event.repeat) return;
      held.current.add(event.key);
      steerByKeys();
    } else if (onLift && (HIGHER.includes(event.key) || LOWER.includes(event.key))) {
      if (event.repeat) return;
      held.current.add(event.key);
      raiseByKeys();
    } else if (UP.includes(event.key) || DOWN.includes(event.key)) {
      event.preventDefault();
      if (!event.repeat) shift(gear + (UP.includes(event.key) ? 1 : -1));
    }
  });
  const up = useEffectEvent((event: KeyboardEvent) => {
    if (!held.current.delete(event.key)) return;
    if (HIGHER.includes(event.key) || LOWER.includes(event.key)) raiseByKeys();
    else steerByKeys();
  });
  const letGo = useEffectEvent(() => {
    held.current.clear();
    steer(0);
    if (onLift) raise(0);
  });
  useEffect(() => {
    const [onDown, onUp, onBlur] = [(event: KeyboardEvent) => down(event), (event: KeyboardEvent) => up(event), () => letGo()];
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  /** Runs with the pointer for as long as it is down. */
  const drag = (move: (across: number, up: number) => void) => ({
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture?.(event.pointerId);
      follow(event, move);
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (event.buttons > 0) follow(event, move);
    },
  });
  const follow = (event: PointerEvent<HTMLDivElement>, move: (across: number, up: number) => void) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    move((event.clientX - left) / width, 1 - (event.clientY - top) / height);
  };
  /** When the lever itself has the focus, the arrow keys move it instead of the throttle. */
  const raiseByArrow = (event: Press) => {
    const way = Number(event.key === 'ArrowUp') - Number(event.key === 'ArrowDown');
    if (way === 0) return;
    event.preventDefault();
    event.stopPropagation();
    raise(event.type === 'keydown' ? way : 0);
  };
  /** Home and End come on top of the arrow keys, which are heard everywhere. */
  const ends = (event: Press) => {
    if (event.key === 'Home') shift(0);
    if (event.key === 'End') shift(GEARS.length - 1);
  };

  return (
    <div className={styles.helm}>
      <div
        className={styles.rudder}
        role="slider"
        tabIndex={0}
        aria-label={t.rudder}
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(turn * 100)}
        aria-valuetext={turn < -0.05 ? t.turns.left : turn > 0.05 ? t.turns.right : t.turns.none}
        {...drag((across) => steer(Math.max(-1, Math.min(1, (across - 0.5) / 0.36))))}
        onPointerUp={() => steer(0)}
        onPointerCancel={() => steer(0)}
      >
        <svg className={styles.ways} viewBox="0 0 100 30" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <path d="m14 8-7 7 7 7M86 8l7 7-7 7" />
        </svg>
        <span className={styles.knob} style={{ left: `${50 + turn * 34}%` }} />
      </div>
      {onLift && (
        <div
          className={styles.lift}
          role="slider"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label={t[lever].name}
          aria-valuemin={-100}
          aria-valuemax={100}
          aria-valuenow={Math.round(lift * 100)}
          aria-valuetext={lift < -0.05 ? t.down : lift > 0.05 ? t.up : t[lever].none}
          onKeyDown={raiseByArrow}
          onKeyUp={raiseByArrow}
          onBlur={() => raise(0)}
          {...drag((_, high) => raise(Math.max(-1, Math.min(1, (high - 0.5) / 0.32))))}
          onPointerUp={() => raise(0)}
          onPointerCancel={() => raise(0)}
        >
          <svg className={styles.ways} viewBox="0 0 30 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <path d="m8 13 7-7 7 7M8 87l7 7 7-7" />
          </svg>
          <span className={styles.knob} style={{ top: `${50 - lift * 30}%` }} />
        </div>
      )}
      <div
        className={styles.throttle}
        role="slider"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={t.throttle}
        aria-valuemin={0}
        aria-valuemax={GEARS.length - 1}
        aria-valuenow={gear}
        aria-valuetext={t.gears[GEARS[gear]!.id]}
        onKeyDown={ends}
        {...drag((_, high) => shift(Math.floor(high * GEARS.length)))}
      >
        {GEARS.map(({ id }, i) => (
          <span key={id} className={styles.gear} data-on={i === gear} style={{ bottom: `${((i + 0.5) / GEARS.length) * 100}%` }}>{t.gears[id]}</span>
        ))}
        <span className={styles.lever} style={{ bottom: `${((gear + 0.5) / GEARS.length) * 100}%` }} />
      </div>
    </div>
  );
}
