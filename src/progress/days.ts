import { HOWS, SKILL_IDS, skillOf, TOPICS } from '../maths';
import type { How, Solved, TopicId } from '../maths';

/** What was done on one day. Only for the page for adults: nothing of it is shown to the player. */
export interface Day {
  /** Time with the page in sight. */
  seconds: number;
  /** How many tasks of each topic ended in each way, in the order of `HOWS`. */
  tasks: Readonly<Partial<Record<TopicId, readonly number[]>>>;
}

/** By date on this device, such as `2027-01-31`. */
export type Days = Readonly<Record<string, Day>>;

/** So many days are kept. Days without the app are not counted. */
export const MOST_DAYS = 60;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const two = (n: number): string => String(n).padStart(2, '0');

/** The date where the player is. */
export const dateOf = (now: Date): string => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;

const NOTHING: Day = { seconds: 0, tasks: {} };

function withDay(days: Days, date: string, day: Day): Days {
  const all = { ...days, [date]: day };
  const dates = Object.keys(all).sort();
  return Object.fromEntries(dates.slice(-MOST_DAYS).map((one) => [one, all[one]!]));
}

export function addSeconds(days: Days, date: string, seconds: number): Days {
  const day = days[date] ?? NOTHING;
  return withDay(days, date, { ...day, seconds: day.seconds + seconds });
}

/** Counts a task once, under the hardest skill in it. */
export function addTask(days: Days, date: string, task: readonly Solved[]): Days {
  const hardest = task.reduce<Solved | null>((most, one) => (most && SKILL_IDS.indexOf(most.problem.skill) >= SKILL_IDS.indexOf(one.problem.skill) ? most : one), null);
  if (!hardest) return days;
  const day = days[date] ?? NOTHING;
  const { topic } = skillOf(hardest.problem.skill);
  const before = day.tasks[topic] ?? HOWS.map(() => 0);
  const ended = HOWS.indexOf(hardest.how);
  return withDay(days, date, { ...day, tasks: { ...day.tasks, [topic]: before.map((count, i) => (i === ended ? count + 1 : count)) } });
}

/** How many tasks of a topic ended in this way. */
export const countOf = (day: Day | undefined, topic: TopicId, how: How): number => day?.tasks[topic]?.[HOWS.indexOf(how)] ?? 0;

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

/** One day from a save, or null when it is damaged. A topic this version does not have is left out. */
export function readDay(date: string, entry: unknown): Day | null {
  if (!DATE.test(date) || typeof entry !== 'object' || entry === null) return null;
  const { seconds, tasks } = entry as Record<string, unknown>;
  if (!isCount(seconds) || typeof tasks !== 'object' || tasks === null) return null;
  const counts = Object.entries(tasks).filter(([topic, ended]) => Object.hasOwn(TOPICS, topic) && Array.isArray(ended) && ended.length === HOWS.length && ended.every(isCount));
  return { seconds, tasks: Object.fromEntries(counts) };
}
