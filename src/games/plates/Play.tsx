import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import type { OwnLesson } from '../TaskPanel';
import { SHOW_SECONDS, useTries } from '../tries';
import { useSteps } from '../useSteps';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, tone, useReducedMotion } from '../../ui';
import { isTight, snap } from './filling';
import { FULL } from './flat';
import type { P2 } from './flat';
import { Drawing, Keys, Numbers } from './Keys';
import { countIn, lying, pictureOf, stepsOf, tileOf } from './picture';
import type { Moment, Now, Press } from './picture';
import { flipOver, formOf, isHanded, PLAIN, turnOn } from './pieces';
import type { Way } from './pieces';
import { isEmpty, isRight, NOTHING, ON_WHEELS, paintedIn, paintedOf, READING, tasksFor, TASKS_PER_LEVEL } from './rules';
import type { Made, Task } from './rules';
import { Scene } from './Scene';
import { cameraFor, onScreen } from './view';
import { WORDS } from './words';
import type { Said } from './words';
import styles from './Play.module.css';

/** What the player has made in this task, and has in hand. */
interface State {
  made: Made;
  given: Made | null;
  changed: boolean;
  held: ({ plate: number } & Way) | null;
  /** What the half picture is built with: whole squares, or half ones that are turned. */
  halves: boolean;
  way: Way;
}
const START: State = { made: NOTHING, given: null, changed: false, held: null, halves: false, way: PLAIN };

/** Seconds the scene needs to show what an answer does. */
function shows(task: Task): number {
  switch (task.kind) {
    case 'sort': return 1.1;
    case 'squares': return 0.7 + task.hole.high * 0.22;
    default: return 0.45;
  }
}

/** What is seen after a miss, in a few words without numbers. */
function missed(task: Task, made: Made, misses: (typeof MISSES)['nb']): string {
  switch (task.kind) {
    case 'sort': return misses.fits;
    case 'compose': return isTight(task.hole, task.plates, made.puts) ? misses.fits : misses.gap;
    case 'mirror': return misses.different;
    case 'parts': {
      const off = paintedOf(task).map((count, i) => Math.sign(paintedIn(made.chosen, i) - count));
      return off.every((one) => one <= 0) ? misses.little : off.every((one) => one >= 0) ? misses.much : misses.fits;
    }
    case 'squares': return made.number < countIn(task) ? misses.few : misses.many;
    case 'make': {
      const count = (made.plate?.[0] ?? 0) * (made.plate?.[1] ?? 0);
      // As many as they should be, but not as high as it was said.
      return count === task.count ? misses.fits : count < task.count ? misses.few : misses.many;
    }
  }
}

/** The shape of the scene, so that the keys lie over what is seen. A wide one until it has been measured. */
function useAspect() {
  const box = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(1);
  useLayoutEffect(() => {
    const measure = () => {
      const { clientWidth, clientHeight } = box.current!;
      if (clientWidth > 0 && clientHeight > 0) setAspect(clientWidth / clientHeight);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, []);
  return [box, aspect] as const;
}

const Arrow = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
    <path d="M6.500 7a8 8 0 1 1-2 7M6 2.500V7.500H11" transform="matrix(-1 0 0 1 24 0)" />
  </svg>
);
const Across = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M9.500 6v12H2.500zM14.500 6v12h7z" /><path d="M12 3v18" strokeDasharray="2.500 2.500" />
  </svg>
);
const Tile = ({ mask }: { mask: number }) => {
  const at = ([x, y]: P2): string => `${12 + x * 18},${12 - y * 18}`;
  return <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points={tileOf(mask).map(at).join(' ')} /></svg>;
};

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

const thud = () => noise({ frequency: 260, duration: 0.08, volume: 0.15 });
const clank = () => {
  noise({ frequency: 1500, duration: 0.05, volume: 0.16 });
  tone({ frequency: 420, to: 390, duration: 0.18, shape: 'triangle', volume: 0.04 });
};
/** The arc of the welder. */
const hiss = () => noise({ frequency: 3800, duration: 1.4, volume: 0.07, sharpness: 0.5 });

/** Sort plates, fill holes, build the other half, paint a share, and find how many squares there are. */
export default function Play({ level, choosePractice, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const reduced = useReducedMotion();
  const calm = reduced || !hasWebGL();
  const deal = (at: number, before?: Task) => tasksFor((count) => choosePractice(count), at, createRng(newSeed()), before);
  const [tasks, setTasks] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const [trip, setTrip] = useState(0);
  const [state, setState] = useState(START);
  const [box, aspect] = useAspect();
  const task = tasks[at]!;
  const { made, given, changed, held, halves, way } = state;
  const welded = task.kind === 'compose' || task.kind === 'squares' || task.kind === 'mirror';
  const tries = useTries({
    reading: READING[task.kind],
    tell: (how) => {
      solveTask([{ problem: task.practice, how }]);
      if (how === 'alone' || how === 'helped') {
        play('coins');
        if (welded && !calm) hiss();
      }
    },
  });
  const { phase, open, busy } = tries;
  const moment: Moment = busy ? 'answered' : phase;
  const count = useMemo(() => stepsOf(task), [task]);
  const step = useSteps(phase === 'showing', count, calm ? 0 : Math.min(1.2, SHOW_SECONDS / (count + 0.5)));
  const now: Now = { task, made, given, moment, changed, step, held };
  const picture = pictureOf(now, aspect, t);
  const [left, low, right, high] = picture.frame;
  const place = useMemo(() => onScreen(cameraFor([left, low, right, high], aspect)), [left, low, right, high, aspect]);

  const change = (next: Partial<Made>, more: Partial<State> = {}) => setState({ ...state, ...more, made: { ...made, ...next }, changed: true });
  const choose = (id: number) => {
    clank();
    change({ chosen: made.chosen.includes(id) ? made.chosen.filter((one) => one !== id) : [...made.chosen, id] });
  };

  /** A plate that is held goes into the hole. Otherwise the one that lies there is taken up. */
  const pressHole = (x: number, y: number) => {
    if (task.kind !== 'compose') return;
    const puts = lying(now);
    const { hole, plates } = task;
    const put = held && snap(hole, plates, puts, held.plate, held, [x, y]);
    if (put) {
      clank();
      change({ puts: [...puts, put] }, { held: null });
      return;
    }
    const there = puts.findLast((one) => formOf(plates[one.plate]!.id, one).cells.some(([cx, cy]) => one.x + cx === x && one.y + cy === y));
    if (!there) {
      thud();
      return;
    }
    clank();
    change({ puts: puts.filter((one) => one !== there) }, { held: { plate: there.plate, turn: there.turn, flip: there.flip } });
  };
  const tool = halves ? formOf('corner', way).cells[0]![2] : FULL;
  const pressMirror = (x: number, y: number) => {
    if (task.kind !== 'mirror') return;
    clank();
    const i = y * task.given.wide + x;
    change({ built: task.given.cells.map((_, k) => (k === i ? (made.built[k] === tool ? 0 : tool) : (made.built[k] ?? 0))) });
  };

  const press = (what: Press) => {
    if (!open) return;
    switch (what.kind) {
      case 'choose': choose(what.id); return;
      case 'hold':
        if (task.kind !== 'compose') return;
        noise({ frequency: 900, duration: 0.05, volume: 0.14 });
        setState({ ...state, held: held?.plate === what.plate ? null : { plate: what.plate, ...task.plates[what.plate]!.way } });
        return;
      case 'cell': (task.kind === 'compose' ? pressHole : pressMirror)(what.x, what.y); return;
      case 'size':
        clank();
        change({ plate: [what.long, what.high] });
    }
  };
  const canTurn = open && (held !== null || (task.kind === 'mirror' && halves));
  const move = (next: (way: Way) => Way) => {
    if (!canTurn) return;
    noise({ frequency: 700, duration: 0.06, volume: 0.14 });
    setState(held ? { ...state, held: { plate: held.plate, ...next(held) } } : { ...state, way: next(way) });
  };
  const setNumber = (number: number) => {
    if (!open) return;
    noise({ frequency: 1900, duration: 0.03, volume: 0.25 });
    change({ number: Math.min(ON_WHEELS, number) });
  };

  const ready = open && changed && !isEmpty(made);
  const answer = () => {
    if (!ready) return;
    setState({ ...state, given: made, changed: false, held: null });
    tries.answer(isRight(task, made), calm ? 0 : shows(task));
  };
  const next = () => tries.goOn(() => {
    const last = at + 1 === tasks.length;
    if (last) finishLevel();
    if (!nextTask()) return false;
    if (last) setTasks(deal(level + 1, task));
    setAt(last ? 0 : at + 1);
    setTrip(trip + 1);
    setState(START);
    return true;
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    if (event.key.startsWith('Arrow') && canTurn) {
      event.preventDefault();
      move(event.key === 'ArrowRight' ? turnOn : event.key === 'ArrowLeft' ? (one) => turnOn(turnOn(turnOn(one))) : flipOver);
    } else if (task.kind === 'squares' && /^\d$/.test(event.key)) setNumber((made.number % 10) * 10 + Number(event.key));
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

  const whole = countIn(task);
  // The scene itself is the picture that helps, so there is none beside it, and it keeps its size.
  const lesson: OwnLesson = { help: { picture: null, says: t.help(task) }, show: { picture: null, says: t.shown(task, whole) } };
  const [turns, flips] = task.kind === 'compose' ? [true, task.plates.some(({ id }) => isHanded(id))] : [task.kind === 'mirror' && task.slanted, false];
  return (
    <PlayArea
      foot={t.level(level, at + 1, TASKS_PER_LEVEL)}
      scene={(
        <>
          <Scene trip={trip} label={t.scene(task)} picture={picture} welds={phase === 'done' && !busy} fallback={<Drawing picture={picture} place={place} />} />
          <div ref={box} className={styles.over}>
            {!hasWebGL() && <Numbers chalk={picture.chalk} place={place} />}
            <Keys keys={picture.keys} place={place} disabled={!open} onPress={press} />
          </div>
        </>
      )}
    >
      <TaskPanel
        tries={tries}
        question={t.question(task)}
        missed={given ? missed(task, given, misses) : ''}
        solved={t.solved(task, whole)}
        spoken={t.spoken}
        lesson={lesson}
        onNext={next}
      >
        {task.kind === 'squares' ? (
          <div className={styles.counting}>
            <Counter value={made.number} disabled={!open} onChange={setNumber} t={t} />
            <Button look="primary" disabled={!ready} onClick={answer}>{t.ready}</Button>
          </div>
        ) : (
          <div className={styles.tools}>
            {task.kind === 'mirror' && task.slanted && (
              <>
                <Button aria-label={t.tool.square} title={t.tool.square} aria-pressed={!halves} disabled={!open} onClick={() => setState({ ...state, halves: false })}><Tile mask={FULL} /></Button>
                <Button aria-label={t.tool.corner} title={t.tool.corner} aria-pressed={halves} disabled={!open} onClick={() => setState({ ...state, halves: true })}><Tile mask={formOf('corner', way).cells[0]![2]} /></Button>
              </>
            )}
            {turns && <Button title={`${t.turn} →`} disabled={!canTurn} onClick={() => move(turnOn)}><Arrow />{t.turn}</Button>}
            {flips && <Button title={`${t.flip} ↑`} disabled={!canTurn} onClick={() => move(flipOver)}><Across />{t.flip}</Button>}
            <Button look="primary" disabled={!ready} onClick={answer}>{t.ready}</Button>
          </div>
        )}
      </TaskPanel>
    </PlayArea>
  );
}
