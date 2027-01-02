import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { useTries } from '../tries';
import type { Tries } from '../tries';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, tone, useReducedMotion } from '../../ui';
import type { Stack } from './drawing';
import { lessonFor } from './lessons';
import { answerOf, countOf, EMPTY, isBuilt, isRightStack, put, READING, seenFrom, take, tasksFor, TASKS_PER_LEVEL, turned, turnedSquares } from './rules';
import type { Task } from './rules';
import { FILLS, LOADS, LOWERS, Scene } from './Scene';
import type { Mode } from './Scene';
import { Elevation, Sketch } from './Sketch';
import { WORDS } from './words';
import type { Said } from './words';
import styles from './Play.module.css';

/** What the player has made in this task. */
interface Made {
  stack: Stack;
  /** The number on the wheels. */
  number: number;
  /** The last answer, and whether anything has been changed since. */
  given: { stack: Stack; number: number } | null;
  changed: boolean;
}
const NOTHING: Made = { stack: EMPTY, number: 0, given: null, changed: false };

function modeOf(task: Task, made: Made, { phase, busy, missed }: Tries): Mode {
  const given = made.given?.number ?? 0;
  switch (task.kind) {
    case 'cubes':
      if (busy || phase === 'done') return { kind: 'loads', stack: task.stack, count: given, missed };
      return phase === 'asking' ? { kind: 'stands', stack: task.stack } : { kind: 'apart', stack: task.stack, counted: phase === 'showing', missed };
    case 'volume':
      if (phase === 'showing') return { kind: 'fills', count: answerOf(task), slowly: true };
      return { kind: 'fills', count: made.given && !made.changed ? given : null, slowly: false };
    default:
      return phase === 'showing' ? { kind: 'builds', stack: task.stack } : { kind: 'stands', stack: made.stack };
  }
}

/** The drawings that are asked for, on a clipboard over the scene. What was wrong in the last answer is hatched. */
function Clipboard({ task, wrong, t }: { task: Extract<Task, { kind: 'build' | 'views' }>; wrong: Stack | null; t: Said }) {
  const [large, setLarge] = useState(false);
  const sides = task.kind === 'build' ? [] : task.given;
  return (
    <div className={`${styles.clipboard} ${styles[`sheets${Math.max(1, sides.length)}`]} ${large ? styles.large : ''}`}>
      <span className={styles.clip} aria-hidden="true" />
      {task.kind === 'build'
        ? <Sketch stack={task.stack} built={wrong} says={t.drawing(task.stack)} />
        : sides.map((side) => (
          <figure key={side} className={styles.sheet}>
            <Elevation stack={task.stack} side={side} built={wrong} says={t.sideDrawing(side, seenFrom(task.stack, side))} />
            <figcaption aria-hidden="true">{t.side[side]}</figcaption>
          </figure>
        ))}
      <button type="button" className={styles.enlarge} aria-label={t.larger} aria-pressed={large} onClick={() => setLarge(!large)} />
    </div>
  );
}

/** Where a side of the ground is on the keys after so many quarter turns: below to the left, below to the right, and on around. */
const CORNERS = [styles.belowLeft, styles.belowRight, styles.aboveRight, styles.aboveLeft];

/** Nine keys that lie as the squares do in the picture. */
function Squares({ stack, turn, disabled, sides, onPress, t }: { stack: Stack; turn: number; disabled: boolean; sides: boolean; onPress: (square: number) => void; t: Said }) {
  return (
    <div className={styles.squares} role="group" aria-label={t.squares}>
      {turnedSquares(turn).map((square, i) => {
        const [x, z] = [i % stack.wide, Math.floor(i / stack.wide)];
        const height = stack.heights[square]!;
        return (
          <button
            key={i}
            type="button"
            className={styles.square}
            style={{ gridColumn: `${x - z + 3} / span 2`, gridRow: `${x + z + 1} / span 2` }}
            aria-label={t.square(square + 1, height)}
            data-height={height}
            disabled={disabled}
            onClick={() => onPress(square)}
          >
            {height || ''}
          </button>
        );
      })}
      {sides && (['front', 'right'] as const).map((side, i) => <span key={side} className={`${styles.side} ${CORNERS[(turn + i) % 4]}`} aria-hidden="true">{t.ground[side]}</span>)}
    </div>
  );
}

const Arrow = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
    <path d="M4 11c0-3 3.6-5 8-5s8 2 8 5-3.600 5-8 5H8m3-3.500L7.500 16l3.500 3.500" />
  </svg>
);
const FromAbove = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
    <path d="M12 3v7m-3-2.500 3 3 3-3M12 13l8 4-8 4-8-4z" />
  </svg>
);

/** Tens and ones on two wheels. */
function Counter({ value, disabled, onChange, t }: { value: number; disabled: boolean; onChange: (value: number) => void; t: Said }) {
  const wheels = [{ name: t.tens, unit: 10, digit: Math.floor(value / 10) }, { name: t.ones, unit: 1, digit: value % 10 }];
  return (
    <div className={styles.counter} role="group" aria-label={t.counter}>
      {wheels.map(({ name, unit, digit }) => {
        const turnTo = (next: number) => onChange(value + (((next + 10) % 10) - digit) * unit);
        return (
          <div key={unit} className={styles.wheel} role="group" aria-label={name}>
            <Button aria-label={t.more} disabled={disabled} onClick={() => turnTo(digit + 1)}>▲</Button>
            <output>{digit}</output>
            <Button aria-label={t.less} disabled={disabled} onClick={() => turnTo(digit - 1)}>▼</Button>
          </div>
        );
      })}
    </div>
  );
}

/** Build what is drawn, or find out how many containers there are. */
export default function Play({ level, choosePractice, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number, before?: Task) => tasksFor((count) => choosePractice(count), at, createRng(newSeed()), before);
  const [tasks, setTasks] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const [trip, setTrip] = useState(0);
  const [made, setMade] = useState(NOTHING);
  const [turn, setTurn] = useState(0);
  const [above, setAbove] = useState(false);
  const [taking, setTaking] = useState(false);
  const task = tasks[at]!;
  const tries = useTries({
    reading: READING[task.kind],
    tell: (how) => {
      solveTask([{ problem: task.practice, how }]);
      if (how === 'alone' || how === 'helped') play('coins');
    },
  });
  const { phase, open, busy } = tries;
  const build = isBuilt(task);

  const press = (square: number) => {
    if (!open) return;
    const stack = (taking ? take : put)(made.stack, square);
    if (!stack) {
      noise({ frequency: 260, duration: 0.08, volume: 0.15 });
      return;
    }
    tone({ frequency: taking ? 90 : 130, to: taking ? 130 : 90, duration: 0.6, shape: 'sawtooth', volume: 0.025 });
    noise({ frequency: 320, delay: calm || taking ? 0 : LOWERS * 0.85, duration: 0.12, volume: 0.22 });
    setMade({ ...made, stack, changed: true });
  };
  const setNumber = (number: number) => {
    if (!open) return;
    noise({ frequency: 1900, duration: 0.03, volume: 0.25 });
    setMade({ ...made, number, changed: true });
  };

  const ready = open && made.changed && (build ? countOf(made.stack) > 0 : made.number > 0);
  const answer = () => {
    if (!ready) return;
    setMade({ ...made, given: { stack: made.stack, number: made.number }, changed: false });
    // Seen from the same corner as the drawing.
    setTurn(0);
    setAbove(false);
    setTaking(false);
    const [right, seconds] = build ? [isRightStack(task, made.stack), 0.9] : [made.number === answerOf(task), task.kind === 'cubes' ? LOADS : FILLS];
    if (task.kind === 'cubes' && !calm) tone({ frequency: 58, to: 84, delay: 1.6, duration: 1.8, shape: 'sawtooth', volume: 0.05 });
    tries.answer(right, calm ? 0 : seconds);
  };

  const next = () => tries.goOn(() => {
    const last = at + 1 === tasks.length;
    if (last) finishLevel();
    if (!nextTask()) return false;
    if (last) setTasks(deal(level + 1, task));
    setAt(last ? 0 : at + 1);
    setTrip(trip + 1);
    setMade(NOTHING);
    setTurn(0);
    setAbove(false);
    setTaking(false);
    return true;
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (build || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    if (/^\d$/.test(event.key)) setNumber((made.number % 10) * 10 + Number(event.key));
    else if (event.key === 'Enter' && !event.repeat && ready && !(event.target instanceof Element && event.target.closest('button, a'))) {
      // Otherwise the same press goes on to the button that comes next.
      event.preventDefault();
      answer();
    }
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  const given = made.given;
  const wrong = build && given && !busy && phase === 'helping' ? given.stack : null;
  const mode = modeOf(task, made, tries);
  const missed = task.kind === 'build' ? misses.different : task.kind === 'views' ? misses.fits : given && given.number < answerOf(task) ? misses.few : misses.many;
  const label = task.kind === 'volume' ? t.hold(task.size) : t.scene('stack' in mode ? mode.stack : EMPTY);
  return (
    <PlayArea
      foot={t.level(level, at + 1, TASKS_PER_LEVEL)}
      scene={(
        <>
          <Scene trip={trip} task={task} mode={mode} turn={turn} above={above} onSquare={build && open ? press : null} label={label} drawn={(stack) => turned(stack, turn)} />
          {build && <div className={styles.over}><Clipboard key={trip} task={task} wrong={wrong} t={t} /></div>}
        </>
      )}
    >
      <TaskPanel
        tries={tries}
        question={t.question(task)}
        missed={missed}
        solved={t.solved(task, build ? null : answerOf(task))}
        spoken={t.spoken}
        lesson={lessonFor(task, t)}
        onNext={next}
      >
        {build ? (
          <div className={styles.building}>
            <Squares stack={made.stack} turn={turn} disabled={!open} sides={task.kind === 'views'} onPress={press} t={t} />
            <div className={styles.tools}>
              <Button aria-label={t.turn} title={t.turn} disabled={!open} onClick={() => setTurn(turn + 1)}><Arrow /></Button>
              <Button aria-label={t.above} title={t.above} aria-pressed={above} disabled={!open} onClick={() => setAbove(!above)}><FromAbove /></Button>
              <Button aria-pressed={taking} disabled={!open} onClick={() => setTaking(!taking)}>{t.take}</Button>
              <Button look="primary" disabled={!ready} onClick={answer}>{t.ready}</Button>
            </div>
          </div>
        ) : (
          <div className={styles.counting}>
            <Counter value={made.number} disabled={!open} onChange={setNumber} t={t} />
            <Button look="primary" disabled={!ready} onClick={answer}>{t.ready}</Button>
          </div>
        )}
      </TaskPanel>
    </PlayArea>
  );
}
