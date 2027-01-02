import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { useTries } from '../tries';
import { useSteps } from '../useSteps';
import { useLanguage, useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, tone, useReducedMotion } from '../../ui';
import { helpFace, lessonFor } from './lessons';
import { behind, inDaytime, isRightLength, isRightTime, isSet, MINUTE_STEP, MOST_HOURS, ofDay, READING, tasksFor, TASKS_PER_LEVEL } from './rules';
import type { Task } from './rules';
import { Scene } from './Scene';
import type { Ferry } from './Scene';
import { inFigures, lengthShort } from './time';
import { WORDS } from './words';
import type { Said } from './words';
import styles from './Play.module.css';

/** Seconds the scene takes: the ferry leaves, leaves after it has come back, or goes without the player. */
const LEAVES = 2.6;
const COMES_AND_LEAVES = 3.6;
const MISSES_IT = 1.4;
/** Seconds the game turns the hands for, when it shows how. */
const TURNS = 4.5;

/** What the player has made in this task. */
interface Made {
  /** Minutes since midnight. They go on past midnight and back before it, as the hands are turned. */
  time: number;
  /** On the two wheels, in minutes. */
  lasts: number;
  changed: boolean;
  /** Before or after the answer, at the last miss. */
  side: -1 | 1;
}
const begin = (task: Task): Made => ({ time: isSet(task) ? inDaytime(task.start) : task.from, lasts: 0, changed: false, side: -1 });

/** The board on the quay: what is known about the ferry, in figures. */
function Board({ task, done, t }: { task: Exclude<Task, { kind: 'words' }>; done: boolean; t: Said }) {
  const language = useLanguage();
  const rows: readonly (readonly [string, string])[] =
    task.kind === 'digital' ? [[t.departure, inFigures(task.at)]]
    : task.kind === 'until' ? [[t.now, inFigures(task.from)], [t.departure, inFigures(task.to)]]
    : [[t.departure, inFigures(task.from)], [t.crossing, lengthShort(task.lasts, language)], [t.arrival, done ? inFigures(task.from + task.lasts) : '?']];
  return (
    <dl className={styles.board} aria-label={t.board}>
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Hours and minutes on two wheels, for how long it is. */
function Wheels({ lasts, disabled, onChange, t }: { lasts: number; disabled: boolean; onChange: (lasts: number) => void; t: Said }) {
  const [hours, minutes] = [Math.floor(lasts / 60), lasts % 60];
  const wheels = [
    { name: t.hours, unit: t.short, value: hours, turn: (by: number) => onChange(((hours + by + MOST_HOURS + 1) % (MOST_HOURS + 1)) * 60 + minutes) },
    { name: t.minutes, unit: t.min, value: minutes, turn: (by: number) => onChange(hours * 60 + ((minutes + by * MINUTE_STEP + 60) % 60)) },
  ];
  return (
    <div className={styles.wheels} role="group" aria-label={t.wheels}>
      {wheels.map(({ name, unit, value, turn }) => (
        <div key={name} className={styles.wheel} role="group" aria-label={name}>
          <Button aria-label={t.more} disabled={disabled} onClick={() => turn(1)}>▲</Button>
          <output>{value}<small>{unit}</small></output>
          <Button aria-label={t.less} disabled={disabled} onClick={() => turn(-1)}>▼</Button>
        </div>
      ))}
    </div>
  );
}

/** Set the clock of the ferry quay, or say how long it is until the ferry leaves. */
export default function Play({ level, choosePractice, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const language = useLanguage();
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (before?: Task) => tasksFor((count) => choosePractice(count), createRng(newSeed()), before);
  const [tasks, setTasks] = useState(() => deal());
  const [at, setAt] = useState(0);
  const [trip, setTrip] = useState(0);
  const task = tasks[at]!;
  const [made, setMade] = useState(() => begin(task));
  /** Where a pull of the hand has come, before it is rounded to a step. */
  const pulled = useRef(0);
  const tries = useTries({
    reading: READING[task.kind],
    tell: (how) => {
      solveTask([{ problem: task.practice, how }]);
      if (how === 'alone' || how === 'helped') play('coins');
    },
  });
  const { phase, open, busy, missed } = tries;
  const showing = phase === 'showing';
  const set = isSet(task);
  const step = set ? task.step : MINUTE_STEP;

  const tick = () => noise({ frequency: 2400, duration: 0.025, volume: 0.22 });
  const turnTo = (time: number) => {
    if (!open || time === made.time) return;
    tick();
    setMade({ ...made, time, changed: true });
  };
  const wheel = (lasts: number) => {
    if (!open) return;
    tick();
    setMade({ ...made, lasts, changed: true });
  };
  /** The minute that the player's finger points at, from 0 to 60. */
  const pull = (minute: number, first: boolean) => {
    if (!open || !set) return;
    const from = first ? made.time : pulled.current;
    // The short way round from where it was.
    const by = ((((minute - from) % 60) + 90) % 60) - 30;
    pulled.current = from + by;
    turnTo(Math.round(pulled.current / step) * step);
  };

  const ready = open && made.changed && (set || made.lasts > 0);
  const answer = () => {
    if (!ready) return;
    const right = set ? isRightTime(task, made.time) : isRightLength(task, made.lasts);
    const side: -1 | 1 = (set ? behind(made.time, task.target) : made.lasts - task.lasts) < 0 ? -1 : 1;
    setMade({ ...made, changed: false, side });
    const seconds = !right ? MISSES_IT : missed > 0 ? COMES_AND_LEAVES : LEAVES;
    if (!calm) {
      // The horn, as the ferry sets off.
      if (right) tone({ frequency: 146, delay: seconds - 1, duration: 1.1, shape: 'sawtooth', volume: 0.06 });
      else tone({ frequency: 110, to: 70, delay: 0.1, duration: 1.2, shape: 'sawtooth', volume: 0.03 });
    }
    tries.answer(right, calm ? 0 : seconds);
  };

  const next = () => tries.goOn(() => {
    const last = at + 1 === tasks.length;
    if (last) finishLevel();
    if (!nextTask()) return false;
    const dealt = last ? deal(task) : tasks;
    const to = last ? 0 : at + 1;
    if (last) setTasks(dealt);
    setAt(to);
    setTrip(trip + 1);
    setMade(begin(dealt[to]!));
    return true;
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!open || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    const hour = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    const small = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (hour || small) {
      event.preventDefault();
      if (set) turnTo(made.time + hour * 60 + small * step);
      else {
        const all = (MOST_HOURS + 1) * 60;
        wheel((made.lasts + hour * 60 + small * MINUTE_STEP + all) % all);
      }
    } else if (event.key === 'Enter' && !event.repeat && ready && !(event.target instanceof Element && event.target.closest('button, a'))) {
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

  // How long it is, counted up on the wheels while the hands go there.
  const counted = useSteps(showing && !set, 9, calm ? 0 : TURNS / 9);
  const lasts = showing && !set ? Math.round((task.lasts * counted) / 9 / MINUTE_STEP) * MINUTE_STEP : made.lasts;
  // The game turns the hands the short way to the answer.
  const time = !showing ? made.time : set ? made.time - behind(made.time, task.target) : task.to;

  // While the scene shows an answer the controls are closed, so what stands is what was answered.
  const right = set ? isRightTime(task, made.time) : isRightLength(task, made.lasts);
  const ferry: Ferry =
    busy ? (right ? 'leaves' : 'away')
    : phase === 'done' ? 'leaves'
    : showing ? 'shown'
    : phase === 'helping' ? 'away'
    : 'docked';

  const missedWords = task.kind === 'until' ? (made.side < 0 ? misses.short : misses.long) : made.side < 0 ? misses.early : misses.late;
  const question = t.question(task);
  const solved = t.solved(task);
  const face = set && (phase === 'helping' || showing) ? helpFace(task) : null;
  return (
    <PlayArea
      foot={t.level(level, at + 1, TASKS_PER_LEVEL)}
      scene={(
        <div className={styles.scene}>
          <Scene
            trip={trip}
            time={time}
            sweep={showing ? TURNS : 0}
            ferry={ferry}
            side={made.side}
            face={face}
            board={task.kind !== 'words'}
            onPull={set && open ? pull : null}
            label={t.scene(ofDay(time))}
          />
          {task.kind !== 'words' && <div className={styles.over}><Board task={task} done={phase === 'done' || showing} t={t} /></div>}
          <p className="visually-hidden" aria-live="polite">{open ? t.said(made.time) : ''}</p>
        </div>
      )}
    >
      <TaskPanel
        tries={tries}
        question={question}
        missed={missedWords}
        solved={solved}
        spoken={(line) => (line === question ? t.questionSpoken(task) : line === solved ? t.solvedSpoken(task) : line)}
        lesson={lessonFor(task, language)}
        onNext={next}
      >
        {set ? (
          <div className={styles.hands} role="group" aria-label={t.hands} data-rows={step === 1 ? 3 : 2}>
            <Button disabled={!open} onClick={() => turnTo(made.time - 60)}>{t.hourBack}</Button>
            <Button disabled={!open} onClick={() => turnTo(made.time + 60)}>{t.hourOn}</Button>
            {(step === 1 ? [5, 1] : [step]).map((by) => (
              <div key={by} className={styles.pair}>
                <Button disabled={!open} onClick={() => turnTo(made.time - by)}>{t.back(by)}</Button>
                <Button disabled={!open} onClick={() => turnTo(made.time + by)}>{t.on(by)}</Button>
              </div>
            ))}
            <Button look="primary" disabled={!ready} onClick={answer}>{t.ready}</Button>
          </div>
        ) : (
          <div className={styles.counting}>
            <Wheels lasts={lasts} disabled={!open} onChange={wheel} t={t} />
            <Button look="primary" disabled={!ready} onClick={answer}>{t.ready}</Button>
          </div>
        )}
      </TaskPanel>
    </PlayArea>
  );
}
