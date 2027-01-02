import { createRng, STRANDS } from '../maths';
import type { How, Rng, Strand } from '../maths';

/** A shift: a few short jobs, two open places for each, and one weather for the whole harbour. Everything here is pure, from a seed that is kept. */

export const WEATHERS = ['storm', 'fog', 'snow', 'dark'] as const;
/** `dark` is a power cut. */
export type Weather = (typeof WEATHERS)[number];

/** Why a place is closed when it is not the weather. */
export const OTHER_REASONS = ['dentist', 'cold', 'upkeep', 'paint', 'lunch'] as const;
/** `done`: the player has worked there in this shift already. */
export const REASONS = [...WEATHERS, ...OTHER_REASONS, 'done'] as const;
export type Reason = (typeof REASONS)[number];

/** What the rules know about a game. */
export interface Workplace {
  slug: string;
  strand: Strand;
  /** Games with the same mark are nearly the same exercise. At most one of them is offered in a shift. */
  alike?: string;
  /** The player has something open to practise there. */
  ready: boolean;
  /** The weather that closes it first. */
  closedBy: readonly Weather[];
}

export interface Job {
  /** The one or two open places. */
  open: readonly string[];
  /** Why each of the others is closed. */
  closed: Readonly<Record<string, Reason>>;
  /** Where the player has worked in this job. */
  games: readonly string[];
  /** Tasks that were thought about, how many of them went well, and those that were only clicked. */
  tasks: number;
  well: number;
  clicks: number;
  /** The level of the game when the first task was done. */
  level: number;
}

/** What a finished shift gave. */
export type Reward = { kind: 'kroner'; kroner: number } | { kind: 'fuel'; vehicle: string; ml: number };

export interface Shift {
  /** The date it was made, and its number. Together they are the seed. */
  date: string;
  nr: number;
  weather: Weather;
  /** How many jobs, and tasks in each. An adult who changes it does not change a shift that has begun. */
  jobs: number;
  tasks: number;
  /** The places that are left out of this shift, because another that is alike may be offered. */
  out: readonly string[];
  /** The jobs that are over: where, and how many tasks that counted. */
  over: readonly { games: readonly string[]; tasks: number }[];
  /** The job now. Null when the shift is finished. */
  job: Job | null;
  reward?: Reward;
}

/** Everything about shifts that is kept. */
export interface Shifts {
  /** Chosen by an adult. No jobs means no shifts: everything is always open. */
  jobs: number;
  tasks: number;
  now: Shift | null;
  /** Shifts and jobs so far. Both only count up, and nobody is shown them. */
  nr: number;
  turn: number;
  /** The turn when each game was played last, and offered last. */
  played: Readonly<Record<string, number>>;
  offered: Readonly<Record<string, number>>;
  /** Where the player was in each job of the last shift. */
  before: readonly (readonly string[])[];
  /** The weather of the last shift. */
  weather: Weather | null;
  /** Finished shifts that have not been paid, and the tasks that are missing first, because they were only clicked through. */
  unpaid: number;
  owed: number;
}

export const JOBS = [2, 3, 4] as const;
export const TASKS = [3, 4, 6] as const;

export const newShifts = (): Shifts => ({ jobs: 3, tasks: 4, now: null, nr: 0, turn: 0, played: {}, offered: {}, before: [], weather: null, unpaid: 0, owed: 0 });

/** Two open places, so that there is a choice and it is easy. */
export const CHOICE = 2;
/** So many times as many clicks as tasks end a job too. Each takes long enough that clicking is not the quickest way. */
const PATIENCE = 2;
/** This share of the tasks in a job has to go well before the next level of the game opens. */
const WELL = 0.75;
/** A place that was offered and not chosen waits about so many jobs less than one that was. */
const PASSED_BY = 3;
/** How likely the weather is that closes nothing that should be closed, next to one that closes one place. */
const RARELY = 0.5;
/** At most so many places are closed for other reasons than the weather. */
const OTHERS = 2;
/** More unpaid shifts than this are not remembered. */
const MOST_UNPAID = 3;

/** What a job is about. `other` is space or patterns. */
type Kind = 'number' | 'other' | 'free';
const kindOf = (index: number): Kind => (index === 0 ? 'number' : index === 1 ? 'other' : 'free');

type Log = Pick<Shifts, 'played' | 'offered' | 'before'>;

/** When each place had its turn last. Those that are alike share it. */
function turnsOf(places: readonly Workplace[], { played, offered }: Log): Map<string, number> {
  const own = (slug: string): number => Math.max(played[slug] ?? 0, (offered[slug] ?? 0) - PASSED_BY);
  return new Map(places.map(({ slug, alike }) => [slug, alike === undefined ? own(slug) : Math.max(...places.filter((other) => other.alike === alike).map((other) => own(other.slug)))]));
}

interface Made extends Pick<Shift, 'out' | 'over'> {
  /** Offered earlier in this shift. */
  seen: readonly string[];
}

/** The open places for the next job: the ones that were played least lately, of the kind that the job is about. */
function offer(places: readonly Workplace[], log: Log, { out, over, seen }: Made, rng: Rng): string[] {
  const worked = over.flatMap(({ games }) => games);
  const fresh = places.filter(({ slug }) => !worked.includes(slug) && !out.includes(slug));
  // With every topic turned off there is nothing open anywhere. Each game then gives the easiest it has.
  const ready = fresh.some((place) => place.ready) ? fresh.filter((place) => place.ready) : fresh.length > 0 ? fresh : places;
  const turns = turnsOf(places, log);
  const last = log.before[over.length] ?? [];
  const order = new Map(rng.shuffle(ready).map(({ slug }, i) => [slug, i]));
  const first = (a: Workplace, b: Workplace): number =>
    Number(last.includes(a.slug)) - Number(last.includes(b.slug))
    || Number(seen.includes(a.slug)) - Number(seen.includes(b.slug))
    || turns.get(a.slug)! - turns.get(b.slug)!
    || order.get(a.slug)! - order.get(b.slug)!;
  const of = (strand: Strand): Workplace[] => ready.filter((place) => place.strand === strand).sort(first);

  const kind = kindOf(over.length);
  const numbers = of('number');
  // One place with numbers is better than a shift without any.
  if (kind === 'number' && numbers.length > 0) return numbers.slice(0, CHOICE).map(({ slug }) => slug);
  const rest = [...ready].sort(first);
  if (kind === 'free') return rest.slice(0, CHOICE).map(({ slug }) => slug);
  // Both open places are of the same strand, the one that was played least lately. So both come within two shifts.
  const lately = (strand: Strand): number => Math.max(0, ...places.filter((place) => place.strand === strand).map(({ slug }) => log.played[slug] ?? 0));
  const others = rng.shuffle(STRANDS.filter((strand) => strand !== 'number')).sort((a, b) => lately(a) - lately(b)).flatMap(of);
  return [...others, ...rest.filter((place) => !others.includes(place))].slice(0, CHOICE).map(({ slug }) => slug);
}

/** Why each place that is not open is closed. The weather closes what it suits, a few others have reasons of their own, and it closes the rest as well. */
function reasonsFor(places: readonly Workplace[], open: readonly string[], weather: Weather, worked: readonly string[], rng: Rng): Record<string, Reason> {
  const others = rng.shuffle(OTHER_REASONS);
  let used = 0;
  return Object.fromEntries(places.filter(({ slug }) => !open.includes(slug)).map(({ slug, closedBy }): [string, Reason] => {
    if (worked.includes(slug)) return [slug, 'done'];
    if (closedBy.includes(weather) || used === OTHERS) return [slug, weather];
    used += 1;
    return [slug, others[used - 1]!];
  }));
}

const afresh = (open: readonly string[], closed: Job['closed']): Job => ({ open, closed, games: [], tasks: 0, well: 0, clicks: 0, level: 1 });

function nextJob(places: readonly Workplace[], log: Log, shift: Pick<Shift, 'date' | 'nr' | 'weather' | 'out' | 'over'>, seen: readonly string[]): Job {
  const rng = createRng(`shift ${shift.date} ${shift.nr} job ${shift.over.length}`);
  const open = offer(places, log, { ...shift, seen }, rng);
  return afresh(open, reasonsFor(places, open, shift.weather, shift.over.flatMap(({ games }) => games), rng));
}

/** Of those that are alike, one may be offered: the one that was played least lately. */
function leftOut(places: readonly Workplace[], { played }: Log, rng: Rng): string[] {
  const marks = [...new Set(places.flatMap(({ alike }) => (alike === undefined ? [] : [alike])))];
  return marks.flatMap((mark) => {
    const all = rng.shuffle(places.filter(({ alike }) => alike === mark));
    const [chosen] = [...all].sort((a, b) => Number(b.ready) - Number(a.ready) || (played[a.slug] ?? 0) - (played[b.slug] ?? 0));
    return all.filter((place) => place !== chosen).map(({ slug }) => slug);
  });
}

/** A new shift with its first job. */
export function startShift(shifts: Shifts, places: readonly Workplace[], date: string): Shifts {
  const nr = shifts.nr + 1;
  const rng = createRng(`shift ${date} ${nr}`);
  const out = leftOut(places, shifts, rng);
  // What is likely to be open during the shift, to find a weather that does not close it.
  const open: string[] = [];
  const over: Shift['over'][number][] = [];
  for (let i = 0; i < shifts.jobs; i += 1) {
    const offered = offer(places, shifts, { out, over, seen: open }, rng);
    open.push(...offered);
    over.push({ games: offered.slice(0, 1), tasks: 0 });
  }
  // The more it closes that should be closed, the likelier it is. But every weather comes.
  const likely = (weather: Weather): number => Math.max(RARELY, places.reduce((sum, { slug, closedBy }) => sum + (closedBy.includes(weather) ? (open.includes(slug) ? -1 : 1) : 0), 0));
  const [weather] = WEATHERS.filter((one) => one !== shifts.weather).map((one) => [one, rng.next() ** (1 / likely(one))] as const).sort(([, a], [, b]) => b - a)[0]!;
  const shift = { date, nr, weather, jobs: shifts.jobs, tasks: shifts.tasks, out, over: [] };
  return { ...shifts, nr, now: { ...shift, job: nextJob(places, shifts, shift, []) } };
}

/** The job is done: enough tasks that were thought about, or so many clicks that the rest is taken later. */
export const isOver = ({ job, tasks }: Pick<Shift, 'job' | 'tasks'>): boolean => job !== null && (job.tasks >= tasks || job.tasks + job.clicks >= tasks * PATIENCE);

/** The shift that decides what is open now. Null when everything is. */
export const activeShift = ({ jobs, now }: Shifts): (Shift & { job: Job }) | null => (jobs > 0 && now?.job ? (now as Shift & { job: Job }) : null);

const isBegun = ({ over, job }: Shift): boolean => over.length > 0 || (job !== null && job.tasks + job.clicks > 0);

/** True when the place can be opened now. */
export function isOpen(shifts: Shifts, slug: string): boolean {
  const shift = activeShift(shifts);
  return !shift || (shift.job.open.includes(slug) && !isOver(shift));
}

/** Notes a task in the job, or towards what is missing from a shift before it. */
export function countTask(shifts: Shifts, slug: string, hows: readonly How[], level = 1): Shifts {
  if (hows.length === 0) return shifts;
  const clicked = hows.every((how) => how === 'clicked');
  const owed = clicked ? shifts.owed : Math.max(0, shifts.owed - 1);
  const shift = activeShift(shifts);
  if (!shift || !shift.job.open.includes(slug)) return owed === shifts.owed ? shifts : { ...shifts, owed };
  const { job } = shift;
  const well = hows.every((how) => how === 'alone' || how === 'helped');
  const next: Job = {
    ...job,
    games: job.games.includes(slug) ? job.games : [...job.games, slug],
    tasks: job.tasks + (clicked ? 0 : 1), well: job.well + (well ? 1 : 0), clicks: job.clicks + (clicked ? 1 : 0),
    level: job.games.length === 0 ? level : job.level,
  };
  return { ...shifts, owed, now: { ...shift, job: next } };
}

/** The game whose next level opens, when all of the job was done there and it went well. */
export function masteredIn(shift: Shift): string | null {
  const { job, tasks } = shift;
  return job && job.games.length === 1 && isOver(shift) && job.tasks >= tasks && job.well >= WELL * job.tasks ? job.games[0]! : null;
}

/** Goes on from a job that is over to the next one, or ends the shift. */
export function endJob(shifts: Shifts, places: readonly Workplace[]): Shifts {
  const shift = activeShift(shifts);
  if (!shift || !isOver(shift)) return shifts;
  const { job, tasks } = shift;
  const turn = shifts.turn + 1;
  const stamp = (slugs: readonly string[]) => Object.fromEntries(slugs.map((slug) => [slug, turn]));
  const over = [...shift.over, { games: job.games, tasks: Math.min(tasks, job.tasks) }];
  const logged = { ...shifts, turn, played: { ...shifts.played, ...stamp(job.games) }, offered: { ...shifts.offered, ...stamp(job.open) } };
  if (over.length < shift.jobs) {
    const on = { ...shift, over };
    const seen = Object.keys(logged.offered).filter((slug) => logged.offered[slug]! > turn - over.length);
    return { ...logged, now: { ...on, job: nextJob(places, logged, on, seen) } };
  }
  const missing = over.reduce((sum, one) => sum + tasks - one.tasks, 0);
  return {
    ...logged,
    before: over.map(({ games }) => games), weather: shift.weather,
    unpaid: Math.min(MOST_UNPAID, shifts.unpaid + 1), owed: shifts.owed + missing,
    now: { ...shift, over, job: null },
  };
}

/** How many finished shifts are to be paid now. */
export const isDue = ({ unpaid, owed }: Shifts): number => (owed === 0 ? unpaid : 0);

/**
 * What the player finds when the app opens or the base is shown. A shift that has begun goes on, also on another day. One that
 * is finished stays finished for the rest of the day. One from an earlier day that was never begun is made anew.
 */
export function refresh(shifts: Shifts, places: readonly Workplace[], date: string): Shifts {
  if (shifts.jobs === 0 || places.length === 0) return shifts;
  const { now } = shifts;
  if (!now || (now.date !== date && (!now.job || !isBegun(now)))) return startShift(shifts, places, date);
  if (!now.job || isOver(now)) return shifts;
  // A topic that was turned off, or a game that is gone, can leave an open place with nothing in it.
  const { job } = now;
  const nobody = !places.some(({ ready }) => ready);
  if (job.open.every((slug) => places.some((place) => place.slug === slug && (place.ready || nobody || job.games.includes(slug))))) return shifts;
  const made = nextJob(places, shifts, now, []);
  return { ...shifts, now: { ...now, job: { ...job, open: made.open, closed: made.closed } } };
}

/** An adult's choice. It counts at once for a shift that has not begun, and otherwise from the next. */
export function setLength(shifts: Shifts, length: Partial<Pick<Shifts, 'jobs' | 'tasks'>>): Shifts {
  const { now } = shifts;
  return { ...shifts, ...length, now: now?.job && !isBegun(now) ? null : now };
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isName = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 60;
const isNames = (value: unknown): value is string[] => Array.isArray(value) && value.every(isName);
const isIn = <T extends string>(all: readonly T[], value: unknown): value is T => all.includes(value as T);

function readJob(value: unknown): Job | null {
  if (!isObject(value)) return null;
  const { open, closed, games, tasks, well, clicks, level } = value;
  if (!isNames(open) || open.length === 0 || !isObject(closed) || !isNames(games) || !isCount(tasks) || !isCount(well) || !isCount(clicks) || !isCount(level)) return null;
  const reasons = Object.entries(closed).filter((entry): entry is [string, Reason] => isName(entry[0]) && isIn(REASONS, entry[1]));
  return { open, closed: Object.fromEntries(reasons), games, tasks, well, clicks, level };
}

function readReward(value: unknown): Reward | undefined {
  if (!isObject(value)) return undefined;
  if (value.kind === 'kroner' && isCount(value.kroner)) return { kind: 'kroner', kroner: value.kroner };
  return value.kind === 'fuel' && isName(value.vehicle) && isCount(value.ml) ? { kind: 'fuel', vehicle: value.vehicle, ml: value.ml } : undefined;
}

function readShift(value: unknown): Shift | null {
  if (!isObject(value)) return null;
  const { date, nr, weather, jobs, tasks, out, over } = value;
  if (!isName(date) || !isCount(nr) || !isIn(WEATHERS, weather) || !isCount(jobs) || !isCount(tasks) || tasks < 1 || !isNames(out) || !Array.isArray(over)) return null;
  const done = over.flatMap((one: unknown) => (isObject(one) && isNames(one.games) && isCount(one.tasks) ? [{ games: one.games, tasks: one.tasks }] : []));
  const job = value.job === null ? null : readJob(value.job);
  if (done.length !== over.length || (value.job !== null && !job)) return null;
  const reward = readReward(value.reward);
  return { date, nr, weather, jobs, tasks, out, over: done, job, ...(reward && { reward }) };
}

/** From a save. What makes no sense is left out: a new shift is made then, and nothing the player has earned is in here. */
export function readShifts(value: unknown): Shifts {
  const empty = newShifts();
  if (!isObject(value)) return empty;
  const turns = (all: unknown): Record<string, number> =>
    (isObject(all) ? Object.fromEntries(Object.entries(all).filter((entry): entry is [string, number] => isName(entry[0]) && isCount(entry[1]))) : {});
  const count = (one: unknown, otherwise: number): number => (isCount(one) ? one : otherwise);
  const jobs = count(value.jobs, empty.jobs);
  const tasks = count(value.tasks, empty.tasks);
  return {
    jobs: jobs === 0 || (JOBS as readonly number[]).includes(jobs) ? jobs : empty.jobs,
    tasks: (TASKS as readonly number[]).includes(tasks) ? tasks : empty.tasks,
    now: readShift(value.now),
    nr: count(value.nr, 0), turn: count(value.turn, 0),
    played: turns(value.played), offered: turns(value.offered),
    before: Array.isArray(value.before) ? value.before.filter(isNames) : [],
    weather: isIn(WEATHERS, value.weather) ? value.weather : null,
    unpaid: Math.min(MOST_UNPAID, count(value.unpaid, 0)), owed: count(value.owed, 0),
  };
}
