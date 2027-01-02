import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { SHOW_SECONDS, useTries } from '../tries';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, tone, useReducedMotion } from '../../ui';
import { FlagIcon, HelpPlate, ShowPlate } from './Pictures';
import { firstJump, helpRound, lookOf, tasksFor, TASKS_PER_LEVEL } from './rules';
import type { Sign, Task } from './rules';
import { Scene } from './Scene';
import type { View } from './view';
import { WORDS } from './words';
import styles from './Play.module.css';

/** Seconds to look along the line and press a few flags, or to turn the wheels: the quickest somebody who thinks can do it. */
const READING = { repeat: 4, fault: 4, numbers: 5 } as const;

/** What the player has made so far. `answers` are the flags to hoist, the one to put in, or the two numbers. */
interface Made {
  answers: readonly (Sign | number | null)[];
  /** Which flag of the line is changed. */
  at: number | null;
  /** Wrong at the last try, and not touched since. */
  wrong: readonly boolean[];
  /** Right at an earlier try: they stay as they are. */
  locked: readonly boolean[];
  /** The last answer that was sent: the same again would only use up a try. */
  tried: string;
}

const slotsOf = (task: Task): number => (task.kind === 'repeat' ? task.gaps.length : task.kind === 'fault' ? 1 : 2);

function empty(task: Task): Made {
  const none = Array.from({ length: slotsOf(task) }, () => false);
  return { answers: none.map(() => (task.kind === 'numbers' ? 0 : null)), at: null, wrong: none, locked: none, tried: '' };
}

const rightAt = (task: Task, made: Made, i: number): boolean => {
  if (task.kind === 'repeat') return made.answers[i] === task.line[task.gaps[i]!];
  if (task.kind === 'fault') return made.at === task.at && made.answers[0] === task.truth[task.at];
  return made.answers[i] === task.values[task.hidden[i]!];
};

const keyOf = ({ answers, at }: Made): string => `${at} ${answers.join()}`;

/** True when there is a whole answer to send, and it has something new in it. */
function ready(task: Task, made: Made): boolean {
  if (keyOf(made) === made.tried) return false;
  if (task.kind === 'fault') return made.at !== null && made.answers[0] !== null && made.answers[0] !== task.shown[made.at] && !made.wrong[0];
  return made.answers.every((answer, i) => made.locked[i] || (answer !== null && answer !== 0 && !made.wrong[i]));
}

/** What is seen at the mast. `shown` is how much the game has done itself, and `over` that the player has it right. */
function viewOf(task: Task, made: Made, shown: number, over: boolean, help: boolean): View {
  /** The places that the game still has to set right. */
  const todo = made.locked.map((_, i) => i).filter((i) => !rightAt(task, made, i));
  const done = (i: number): boolean => over || (todo.includes(i) && todo.indexOf(i) < shown);
  if (task.kind === 'numbers') {
    return {
      kind: 'numbers',
      boards: task.values.map((value, place) => {
        const i = task.hidden.indexOf(place);
        if (i < 0 || done(i) || made.locked[i]) return { value, look: 'lit' };
        const typed = made.answers[i] as number;
        return made.wrong[i] ? { value: typed, look: 'dark' } : { value: typed === 0 ? null : typed, look: 'set' };
      }),
      jumps: help ? jumpOf(task) : undefined,
    };
  }
  const round = help ? helpRound(task) : undefined;
  if (task.kind === 'repeat') {
    const next = made.answers.findIndex((answer, i) => !made.locked[i] && (answer === null || made.wrong[i]));
    return {
      kind: 'flags',
      flags: task.line.map((sign, place) => {
        const i = task.gaps.indexOf(place);
        if (i < 0 || done(i) || made.locked[i]) return { sign };
        return { sign: made.answers[i] as Sign | null, limp: made.wrong[i], here: i === next && shown === 0 };
      }),
      round,
    };
  }
  const fixed = over || shown > 0;
  return {
    kind: 'flags',
    flags: (fixed ? task.truth : task.shown).map((sign, place) => {
      if (fixed || place !== made.at) return { sign };
      return { sign: (made.answers[0] as Sign | null) ?? sign, limp: made.wrong[0], here: true };
    }),
    round,
  };
}

function jumpOf(task: Extract<Task, { kind: 'numbers' }>) {
  const from = firstJump(task);
  const [a, b] = [task.values[from]!, task.values[from + 1]!];
  return { from, label: `${b > a ? '+' : '−'}${Math.abs(b - a)}` };
}

/** Go on with the line of flags, find the wrong one, or set the numbers that are missing. */
export default function Play({ level, choosePractice, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number, last = '') => tasksFor(choosePractice, at, createRng(newSeed()), TASKS_PER_LEVEL, last);
  const [tasks, setTasks] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const task = tasks[at]!;
  const [made, setMade] = useState(() => empty(task));
  /** The wheel that the next digit from the keyboard goes to: tens and ones of the first number, then of the second. */
  const [wheel, setWheel] = useState(0);
  /** How many places the game has set right, when it does it itself. */
  const [used, setUsed] = useState(0);

  const tries = useTries({
    reading: READING[task.kind],
    tell: (how) => {
      solveTask([{ problem: task.practice, how }]);
      if (how === 'alone' || how === 'helped') play('coins');
    },
  });

  const showing = tries.phase === 'showing';
  const todo = made.locked.filter((_, i) => !rightAt(task, made, i)).length;
  const shown = showing ? (calm ? todo : used) : 0;
  const over = tries.phase === 'done';

  useEffect(() => {
    if (!showing || calm || used >= todo) return;
    const wait = setTimeout(() => {
      setUsed(used + 1);
      noise({ frequency: 900, duration: 0.18, volume: 0.2 });
    }, (SHOW_SECONDS * 1000) / (todo + 1));
    return () => clearTimeout(wait);
  }, [showing, calm, used, todo]);

  const open = tries.open;
  const canSend = open && ready(task, made);

  /** The place that the next flag goes to. */
  const nextSlot = made.answers.findIndex((answer, i) => !made.locked[i] && (answer === null || made.wrong[i]));
  const put = (i: number, answer: Sign | number | null) => {
    const answers = [...made.answers];
    const wrong = [...made.wrong];
    answers[i] = answer;
    wrong[i] = false;
    setMade({ ...made, answers, wrong });
  };
  const flagSound = () => {
    noise({ frequency: 1200, duration: 0.07, volume: 0.22 });
    tone({ frequency: 520, to: 640, duration: 0.08, volume: 0.06, shape: 'triangle' });
  };
  const hoist = (sign: Sign) => {
    if (!tries.open) return;
    const i = task.kind === 'fault' ? (made.at === null || sign === task.shown[made.at] ? -1 : 0) : nextSlot;
    if (i < 0) return;
    flagSound();
    put(i, sign);
  };
  /** The last flag that was hoisted and can still be taken down. */
  const lastHoisted = made.answers.reduce<number>((last, answer, i) => (answer !== null && !made.locked[i] && !made.wrong[i] ? i : last), -1);
  const takeDown = () => {
    if (!tries.open || lastHoisted < 0) return;
    flagSound();
    put(lastHoisted, null);
  };
  /** The flag of the line that is to be changed. Only one can be, so the one chosen before is as it was. */
  const choose = (place: number) => {
    if (!tries.open || task.kind !== 'fault' || made.at === place) return;
    noise({ frequency: 1900, duration: 0.03, volume: 0.22 });
    setMade({ ...made, at: place, answers: [null], wrong: [false] });
  };
  const turn = (i: number, part: 'tens' | 'ones', digit: number) => {
    if (!tries.open || made.locked[i]) return;
    noise({ frequency: 1900, duration: 0.03, volume: 0.25 });
    const old = made.answers[i] as number;
    const next = (digit + 10) % 10;
    put(i, part === 'tens' ? next * 10 + (old % 10) : old - (old % 10) + next);
  };

  const send = () => {
    if (!canSend) return;
    const right = made.answers.map((_, i) => rightAt(task, made, i));
    const all = right.every(Boolean);
    setWheel(0);
    setMade({ ...made, wrong: right.map((ok) => !ok), locked: task.kind === 'fault' ? made.locked : right, tried: keyOf(made) });
    tries.answer(all, calm ? 0 : 0.9);
  };

  const next = () => tries.goOn(() => {
    let following = tasks[at + 1];
    if (!following) finishLevel();
    if (!nextTask()) return false;
    if (following) setAt(at + 1);
    else {
      const dealt = deal(level + 1, lookOf(task));
      following = dealt[0]!;
      setTasks(dealt);
      setAt(0);
    }
    setMade(empty(following));
    setWheel(0);
    setUsed(0);
    return true;
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    const digit = /^\d$/.test(event.key) ? Number(event.key) : -1;
    if (task.kind === 'numbers' && digit >= 0) {
      // Four wheels in a row, and those of a number that is right already are passed over.
      let now = wheel;
      while (now < 4 && made.locked[Math.floor(now / 2)]) now += 1;
      turn(Math.floor((now % 4) / 2), now % 2 === 0 ? 'tens' : 'ones', digit);
      setWheel((now + 1) % 4);
    } else if (task.kind !== 'numbers' && digit > 0 && digit <= task.locker.length) hoist(task.locker[digit - 1]!);
    else if (event.key === 'Backspace') takeDown();
    else if (event.key === 'Enter' && !event.repeat && !(event.target instanceof Element && event.target.closest('button, a'))) {
      // Otherwise the same press goes on to the button that comes after.
      event.preventDefault();
      send();
    }
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  // While the scene still shows the answer, neither the help nor the jumps are there.
  const helping = tries.phase === 'helping';
  const view = viewOf(task, made, shown, over, helping || showing);
  const name = (sign: Sign | null): string => (sign === null ? t.empty : t.signs[sign]);
  const inSight = view.kind === 'flags'
    ? t.flags(view.flags.map(({ sign }) => name(sign)))
    : t.boards(view.boards.map(({ value, look }) => (look === 'dark' || value === null ? t.empty : value)));

  const question = task.kind === 'numbers' ? t.numbers
    : task.kind === 'fault' ? t.fault
    : task.gaps.at(-1) === task.line.length - 1 ? t.goOn : t.middle;

  const help = viewOf(task, made, 0, false, true);
  const whole = viewOf(task, made, shown, over, true);
  let helpSays: string;
  let helpLine: string;
  let showSays: string;
  if (task.kind === 'numbers') {
    const from = firstJump(task);
    helpSays = t.jump(task.values[from]!, task.values[from + 1]!);
    helpLine = t.jumpLine(task.values[from]!, task.values[from + 1]!);
    showSays = t.numbersAre(task.values);
  } else {
    const [from, to] = helpRound(task);
    const full = task.kind === 'repeat' ? task.line : task.truth;
    const round = full.slice(from, to + 1).map(name);
    helpSays = t.round(round);
    helpLine = t.roundLine;
    showSays = task.kind === 'repeat' ? t.flagsAre(round, full.map(name)) : t.flagShould(task.at + 1, name(task.truth[task.at]!));
  }
  const lesson = {
    help: { picture: <HelpPlate view={help} says={helpSays} line={helpLine} />, says: helpSays },
    show: { picture: <ShowPlate view={whole} says={showSays} values={task.kind === 'numbers' && shown === todo ? task.values : undefined} />, says: showSays },
  };

  return (
    <PlayArea
      foot={t.level(level, at + 1, TASKS_PER_LEVEL)}
      scene={<Scene trip={`${level}-${at}`} view={view} onPress={task.kind === 'fault' ? choose : undefined} label={t.scene(inSight)} />}
    >
      <TaskPanel
        tries={tries}
        question={question}
        missed={misses.fits}
        solved={t.solved}
        // The voice says what is at the mast after the question.
        spoken={(line) => (line === question ? `${line} ${inSight}` : line)}
        lesson={lesson}
        onNext={next}
      >
        {task.kind === 'fault' && view.kind === 'flags' && (
          <div className={styles.line} role="group" aria-label={t.line}>
            {view.flags.map(({ sign, limp }, i) => (
              <button key={i} type="button" className={styles.place} aria-label={t.flag(i + 1, name(sign))} aria-pressed={made.at === i} data-limp={limp ?? false} disabled={!tries.open} onClick={() => choose(i)}>
                <FlagIcon sign={sign!} />
              </button>
            ))}
          </div>
        )}
        <div className={task.kind === 'repeat' ? styles.answer : `${styles.answer} ${styles.beside}`}>
          {task.kind === 'numbers' ? (
            <div className={styles.numbers}>
              {made.answers.map((answer, i) => (
                <div key={i} className={styles.number} role="group" aria-label={t.number(i)} data-locked={made.locked[i]}>
                  {(['tens', 'ones'] as const).map((part, j) => {
                    const digit = part === 'tens' ? Math.floor((answer as number) / 10) : (answer as number) % 10;
                    const off = !tries.open || made.locked[i];
                    return (
                      <div key={part} className={styles.wheel} role="group" aria-label={t[part]} data-next={wheel === i * 2 + j}>
                        <Button aria-label={t.up(t[part])} disabled={off} onClick={() => turn(i, part, digit + 1)}>▲</Button>
                        <output>{made.locked[i] ? (part === 'tens' ? Math.floor(task.values[task.hidden[i]!]! / 10) : task.values[task.hidden[i]!]! % 10) : digit}</output>
                        <Button aria-label={t.down(t[part])} disabled={off} onClick={() => turn(i, part, digit - 1)}>▼</Button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.locker} role="group" aria-label={t.locker}>
              {task.locker.map((sign) => (
                <button key={sign} type="button" className={styles.stock} aria-label={t.hoist(t.signs[sign])} disabled={!tries.open || (task.kind === 'fault' ? made.at === null || task.shown[made.at] === sign : nextSlot < 0)} onClick={() => hoist(sign)}>
                  <FlagIcon sign={sign} />
                </button>
              ))}
            </div>
          )}
          <div className={styles.buttons}>
            {task.kind === 'repeat' && <Button disabled={!tries.open || lastHoisted < 0} onClick={takeDown}>{t.back}</Button>}
            <Button look="primary" disabled={!canSend} onClick={send}>{t.send}</Button>
          </div>
        </div>
      </TaskPanel>
    </PlayArea>
  );
}
