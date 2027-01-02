import type { Practice, Rng, SkillId } from '../../maths';

/** As many as in one job of a shift. */
export const TASKS_PER_LEVEL = 4;

/** Minutes in one round of the hour hand, and in a day. */
export const ROUND = 720;
export const DAY = 1440;
/** The clock never starts closer to the answer than this, in minutes on the dial. */
export const APART = 90;
/** The two wheels for "how long until": hours up to this, and minutes five at a time. */
export const MOST_HOURS = 5;
export const MINUTE_STEP = 5;
/** Every length of time that can be set on the wheels, except the one they begin at. */
export const LENGTHS = (MOST_HOURS + 1) * (60 / MINUTE_STEP) - 1;

/** The smallest turn of the minute hand that the task offers, in minutes. */
export type Step = 1 | 5 | 15 | 30;

/** So many hours after an hour of the clock, or before it: `one hour after 3`. */
export interface Moved {
  from: number;
  by: -1 | 1 | 2;
}
const BY: Readonly<Record<string, Moved['by']>> = { later: 1, earlier: -1, 'two-later': 2 };

export type Task =
  /** Set the clock to a time that is said in words. */
  | { kind: 'words'; practice: Practice; target: number; step: Step; start: number; moved?: Moved }
  /** Set the clock to a time that is written in figures, such as 17:25. */
  | { kind: 'digital'; practice: Practice; at: number; target: number; step: Step; start: number }
  /** The ferry leaves at `from` and the crossing takes `lasts`: when is it there? */
  | { kind: 'arrives'; practice: Practice; from: number; lasts: number; target: number; step: Step; start: number }
  /** It is `from` now and the ferry leaves at `to`: how long is it until then? */
  | { kind: 'until'; practice: Practice; from: number; to: number; lasts: number };

export type Kind = Task['kind'];
/** A task that is answered by turning the hands. */
export type SetTask = Exclude<Task, { kind: 'until' }>;
export const isSet = (task: Task): task is SetTask => task.kind !== 'until';

const wrapped = (value: number, round: number): number => ((value % round) + round) % round;
/** Where the hands stand after so many minutes since midnight, from 0 (twelve) to 719. */
export const onDial = (time: number): number => wrapped(time, ROUND);
export const ofDay = (time: number): number => wrapped(time, DAY);
/** How far the hands at `time` are after the ones at `target`, from -360 to 359 minutes. */
export const behind = (time: number, target: number): number => wrapped(time - target + ROUND / 2, ROUND) - ROUND / 2;
/** A time of the dial, taken as the daytime from 6 to 18. */
export const inDaytime = (dial: number): number => (dial < ROUND / 2 ? dial + ROUND : dial);

export const isRightTime = (task: SetTask, time: number): boolean => onDial(time) === task.target;
export const isRightLength = (task: Extract<Task, { kind: 'until' }>, lasts: number): boolean => lasts === task.lasts;

/** Seconds in which even a quick player who thinks has not answered yet. */
export const READING: Readonly<Record<Kind, number>> = { words: 3, digital: 4, arrives: 6, until: 6 };

/** The starts that a task may have: on its own steps, and far from the answer. Where it starts tells nothing. */
export function startsFor(target: number, step: Step): number[] {
  const starts: number[] = [];
  for (let dial = 0; dial < ROUND; dial += step) if (Math.abs(behind(dial, target)) >= APART) starts.push(dial);
  return starts;
}

/** The chance that somebody who only clicks is right at the first try. */
export const luck = (task: Task): number => 1 / (isSet(task) ? startsFor(task.target, task.step).length : LENGTHS);

/**
 * And at the second try, when the first has missed and the help is there. What the help lays open is counted, also for one who does not
 * think: an hour that is lit or drawn as a wedge leaves only the places inside it. The hands stay where they were put.
 */
export function secondLuck(task: Task): number {
  if (isSet(task) && task.kind === 'words') {
    const minute = task.target % 60;
    // The long hand is drawn at twelve: one of the hours, and not the one that missed.
    if (!task.moved && minute === 0) return 1 / (ROUND / 60 - 1);
    // The hour to start from is shown, or the next hour is lit: before it or after it.
    if (task.moved || minute === 30) return 1 / 2;
    // The wedge of the hour, with the places the steps of the task give in it.
    return 1 / (60 / task.step);
  }
  return 1 / (1 / luck(task) - 1);
}

const without = ({ fact }: Practice): string => fact.slice(fact.indexOf('/') + 1);

/** The minute that each fact of `minutes` is about. */
const MINUTES: Readonly<Record<string, number>> = {
  '5-past': 5, '10-past': 10, '20-past': 20, '10-to': 50, '5-to': 55, '20-to': 40, '5-before-half': 25, '5-after-half': 35,
};
/** The hour that a quarter is past, or on the way to. */
const QUARTERS: Readonly<Record<string, readonly number[]>> = {
  'past-easy': [3, 6, 9, 12], past: [1, 2, 4, 5], 'past-late': [7, 8, 10, 11],
  'to-easy': [3, 6, 9, 12], to: [1, 2, 4, 5], 'to-late': [7, 8, 10, 11],
};

const setTask = (kind: 'words', practice: Practice, target: number, step: Step, rng: Rng): Task =>
  ({ kind, practice, target, step, start: rng.pick(startsFor(target, step)) });

const multiple = (rng: Rng, from: number, to: number, step: number): number => rng.int(Math.ceil(from / step), Math.floor(to / step)) * step;

/** When the ferry leaves and how long the crossing is, for a fact of `duration`. */
function crossing(fact: string, rng: Rng): [from: number, lasts: number] {
  const hour = rng.int(7, 18) * 60;
  switch (fact) {
    case 'hours':
      return [hour, rng.int(1, 5) * 60];
    case 'half-hours':
      return [hour + rng.pick([0, 30]), rng.pick([30, 90, 150])];
    case 'within-hour': {
      const lasts = multiple(rng, 15, 45, 5);
      return [hour + multiple(rng, 5, 55 - lasts, 5), lasts];
    }
    case 'quarters':
      return [hour + rng.int(0, 3) * 15, rng.pick([15, 30, 45, 75, 105])];
    case 'over-hour': {
      const lasts = multiple(rng, 15, 55, 5);
      // It goes past the whole hour, and not only up to it.
      return [hour + multiple(rng, 65 - lasts, 55, 5), lasts];
    }
    default:
      return [hour + multiple(rng, 5, 55, 5), rng.int(1, 2) * 60 + multiple(rng, 5, 55, 5)];
  }
}

function make(practice: Practice, rng: Rng): Task {
  const fact = without(practice);
  switch (practice.skill) {
    case 'hours': {
      const by = BY[fact];
      if (by === undefined) return setTask('words', practice, (Number(fact) % 12) * 60, 30, rng);
      const from = rng.int(1, 12);
      const target = onDial((from + by) * 60);
      return { kind: 'words', practice, target, step: 30, start: rng.pick(startsFor(target, 30)), moved: { from, by } };
    }
    case 'halfHours':
      return setTask('words', practice, (Number(fact) % 12) * 60 + 30, 30, rng);
    case 'quarterHours': {
      const hour = rng.pick(QUARTERS[fact]!);
      const target = fact.startsWith('past') ? (hour % 12) * 60 + 15 : onDial((hour % 12) * 60 - 15);
      return setTask('words', practice, target, 15, rng);
    }
    case 'minutes': {
      if (fact === 'digital' || fact === 'digital-minute') {
        // Mostly after twelve, where the clock starts over.
        const hour = rng.chance(0.8) ? rng.int(13, 22) : rng.int(6, 12);
        const step: Step = fact === 'digital' ? 5 : 1;
        const minute = step === 5 ? multiple(rng, 5, 55, 5) : rng.int(0, 11) * 5 + rng.int(1, 4);
        const at = hour * 60 + minute;
        const target = onDial(at);
        return { kind: 'digital', practice, at, target, step, start: rng.pick(startsFor(target, step)) };
      }
      return setTask('words', practice, rng.int(0, 11) * 60 + MINUTES[fact]!, 5, rng);
    }
    default: {
      let [from, lasts] = crossing(fact, rng);
      // Ten minutes is too easy to hit on.
      while (lasts === 10) [from, lasts] = crossing(fact, rng);
      if (rng.chance(0.5)) return { kind: 'until', practice, from, to: from + lasts, lasts };
      const target = onDial(from + lasts);
      return { kind: 'arrives', practice, from, lasts, target, step: 5, start: rng.pick(startsFor(target, 5)) };
    }
  }
}

export const SKILLS: readonly [SkillId, ...SkillId[]] = ['hours', 'halfHours', 'quarterHours', 'minutes', 'duration'];

/** What is asked, so that the same thing does not come twice in a row. */
export const keyOf = (task: Task): string =>
  task.kind === 'until' ? `until ${task.from} ${task.to}`
  : task.kind === 'arrives' ? `arrives ${task.from} ${task.lasts}`
  : task.kind === 'digital' ? `digital ${task.at}`
  : `words ${task.target} ${task.moved?.by ?? 0}`;

/** The tasks of a level. None is like the one before it, nor like `before`, the last one of the level before. */
export function tasksFor(choosePractice: (count: number) => readonly Practice[], rng: Rng, before?: Task): Task[] {
  const left = choosePractice(TASKS_PER_LEVEL).map((practice) => make(practice, rng));
  const tasks: Task[] = [];
  while (left.length > 0) {
    const last = tasks.at(-1) ?? before;
    const differs = last ? left.findIndex((task) => keyOf(task) !== keyOf(last)) : 0;
    let task = left.splice(Math.max(0, differs), 1)[0]!;
    // Only the same one is left: other numbers of the same sort. A whole or half hour has only one.
    for (let i = 0; i < 50 && last && keyOf(task) === keyOf(last); i += 1) task = make(task.practice, rng);
    tasks.push(task);
  }
  return tasks;
}

/** The parts that a length of time is counted in, from `from`: up to the next whole hour, whole hours, and what is left. At least two. */
export function partsOf(from: number, lasts: number): number[] {
  const parts: number[] = [];
  let left = lasts;
  const toHour = (60 - (from % 60)) % 60;
  if (toHour > 0 && toHour < left) {
    parts.push(toHour);
    left -= toHour;
  }
  for (; left >= 60; left -= 60) parts.push(60);
  if (left > 0) parts.push(left);
  if (parts.length > 1) return parts;
  if (lasts >= 60) return [30, 30];
  const tens: number[] = [];
  for (let rest = lasts; rest > 0; rest -= 10) tens.push(rest > 10 ? 10 : rest);
  return tens.length > 1 ? tens : [5, lasts - 5];
}
