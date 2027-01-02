import type { Language } from '../language';
import { createRng, hasEquations, HOWS, isPassed, makeProblem, openSkills, problemText, resting, SKILLS, skillOf, skillProgress, stagesOf, STRANDS, TOPICS } from '../maths';
import type { Course, How, MathsMemory, Skill, SkillId, Strand, TopicId } from '../maths';
import type { Day, Days } from '../progress';
import { dateOf } from '../progress';
import type { Shifts } from '../shift/rules';
import { HINTS, OVERVIEW } from './overviewWords';

/** What the page for adults tells of the log and the memory. Pure, so that it can be tested against what really happened. */

/** So many days are drawn. */
export const SHOWN_DAYS = 14;
/** Things to talk about are made from these last days. */
const TALK_DAYS = 7;
/** With fewer tasks than this in those days, nothing is said about them. */
export const ENOUGH = 10;
/** This share of the tasks clicked through is worth saying. */
const MANY_CLICKS = 0.25;
/** So often before it is worth talking about. */
const OFTEN = 3;
/** A topic goes well when this share of at least `ENOUGH_GOOD` tasks was right at once. */
const GOOD_SHARE = 0.8;
const ENOUGH_GOOD = 8;
const MOST_TALKS = 3;
/** With more clicks than this, as `src/maths/memory.ts` counts them, right answers do not count either. A test holds the two together. */
export const RUSHING = 5;

/** How many tasks ended in each way, in the order of `HOWS`. */
export type Counts = readonly number[];

const none = (): number[] => HOWS.map(() => 0);
const add = (into: number[], more: Counts | undefined): number[] => {
  more?.forEach((n, i) => (into[i] = into[i]! + n));
  return into;
};
export const totalOf = (counts: Counts): number => counts.reduce((sum, n) => sum + n, 0);
export const endedAs = (counts: Counts, how: How): number => counts[HOWS.indexOf(how)]!;

const strandOfTopic = new Map<TopicId, Strand>(SKILLS.map(({ topic, strand }) => [topic, strand]));

/** The last `count` dates up to and with `today`, the oldest first. */
export function datesUpTo(today: string, count: number): string[] {
  const [year, month, day] = today.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => dateOf(new Date(year!, month! - 1, day! - (count - 1 - i), 12)));
}

export interface DayView {
  date: string;
  seconds: number;
  counts: Counts;
}

const dayView = (date: string, day: Day | undefined): DayView => ({
  date, seconds: day?.seconds ?? 0, counts: Object.values(day?.tasks ?? {}).reduce(add, none()),
});

export const daysView = (days: Days, today: string): DayView[] => datesUpTo(today, SHOWN_DAYS).map((date) => dayView(date, days[date]));

/** Whole minutes, and at least one when there was something. */
export const minutesOf = (seconds: number): number => (seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0);

/** The counts of each topic over these dates. */
function byTopic(days: Days, dates: readonly string[]): Map<TopicId, number[]> {
  const topics = new Map<TopicId, number[]>();
  for (const date of dates) {
    for (const [topic, counts] of Object.entries(days[date]?.tasks ?? {}) as [TopicId, Counts][]) {
      let sum = topics.get(topic);
      if (!sum) topics.set(topic, sum = none());
      add(sum, counts);
    }
  }
  return topics;
}

export interface StrandCounts {
  strand: Strand;
  counts: Counts;
}

/** The strands that were practised over the days that are drawn. */
export function strandsPractised(days: Days, today: string): StrandCounts[] {
  const topics = [...byTopic(days, datesUpTo(today, SHOWN_DAYS))];
  return STRANDS.map((strand) => ({ strand, counts: topics.filter(([topic]) => strandOfTopic.get(topic) === strand).reduce((sum, [, counts]) => add(sum, counts), none()) }))
    .filter(({ counts }) => totalOf(counts) > 0);
}

export interface ShiftView {
  /** The date it was made. Null for a shift before the one now. */
  date: string | null;
  done: number;
  jobs: number;
  /** The folders of the games, in the order they were played. */
  games: readonly string[];
}

/** Where the player was in the shift now, or else in the last that was finished. The log does not say more of games than this. */
export function lastShift({ jobs, now, before }: Shifts): ShiftView | null {
  if (jobs === 0) return null;
  if (now) {
    const games = [...new Set([...now.over.flatMap((job) => job.games), ...(now.job?.games ?? [])])];
    if (games.length > 0) return { date: now.date, done: now.over.length, jobs: now.jobs, games };
  }
  const games = [...new Set(before.flat())];
  return games.length > 0 ? { date: null, done: before.length, jobs: before.length, games } : null;
}

/** The sum without its answer, such as `8 + 5` or `3 + ? = 10`. */
export const written = (skill: SkillId, fact: string): string => problemText(makeProblem(skill, createRng(fact), fact)).replace(/ [=≈] \?( kr)?$/, '$1');

/** A fact of a skill that shows what it is about: one of the harder ones. */
const typicalFact = (skill: Skill): string => skill.bands.at(-1)![0]!;

/** A short example of a skill: a sum, or a few words of what is done. */
export const exampleOf = (id: SkillId, language: Language, fact = typicalFact(skillOf(id))): string =>
  // A sum is not broken over two lines.
  (hasEquations(id) ? written(id, fact).replaceAll(' ', '\u00a0') : HINTS[language][id as keyof typeof HINTS.nb]);

/** One sentence on how the game explains a task of this kind, from its own numbers where they show it. */
export function explained(id: SkillId, fact: string, language: Language): string {
  const t = OVERVIEW[language].explain;
  const { topic, max } = skillOf(id);
  if (max === 0) return topic === 'line' || topic === 'balance' || topic === 'map' || topic === 'building' ? t[topic] : t.other;
  const { operation, a, b, c, missing } = makeProblem(id, createRng(fact), fact);
  if (operation === 'times' || operation === 'divide') return t.tables;
  if (operation === 'double' || operation === 'halve') return t.halves;
  if (operation === 'round' || operation === 'estimate-plus' || operation === 'estimate-minus') return t.round;
  if (missing !== 'c') return t.missing;
  if (Math.max(a, b, c) > 20) return t.jumps;
  if (operation === 'plus') {
    const [big, small] = a >= b ? [a, b] : [b, a];
    return big < 10 && c > 10 ? t.fillUp(big, 10 - big, small - (10 - big)) : t.frames;
  }
  return a > 10 && c < 10 ? t.emptyDown(a, a - 10, b - (a - 10)) : t.frames;
}

export interface Talk {
  kind: 'clicked' | 'shown' | 'good' | 'helped';
  /** The topic it is about. Null for clicks that are spread with no easier start to suggest. */
  topic: TopicId | null;
  count: number;
  total: number;
  /** An example, and how the game explains it. */
  example?: { text: string; how: string; seen: boolean };
}

/** The topic that ended in this way most often, if often enough. */
function mostOf(topics: ReadonlyMap<TopicId, Counts>, how: How, least: number): [TopicId, number, number] | null {
  let most: [TopicId, number, number] | null = null;
  for (const [topic, counts] of topics) {
    const n = endedAs(counts, how);
    if (n >= least && (!most || n > most[1])) most = [topic, n, totalOf(counts)];
  }
  return most;
}

/** An example in a topic: what did not go alone lately, or else one of what is open there. */
function exampleIn(topic: TopicId, memory: MathsMemory, course: Course, language: Language): Talk['example'] {
  const back = [...memory.back].reverse().find(({ skill }) => skillOf(skill).topic === topic);
  const open = openSkills(memory, course).filter((id) => skillOf(id).topic === topic);
  const id = back?.skill ?? open.find((one) => !skillProgress(memory, one).sticks) ?? open.at(-1);
  if (!id) return undefined;
  const fact = back?.fact ?? typicalFact(skillOf(id));
  return { text: exampleOf(id, language, fact), how: explained(id, fact, language), seen: back !== undefined };
}

/** Tasks in the days that things to talk about are made from. */
export const tasksLately = (days: Days, today: string): number => [...byTopic(days, datesUpTo(today, TALK_DAYS)).values()].reduce((sum, counts) => sum + totalOf(counts), 0);

/**
 * Two or three things to talk about, by rules from the last week of the log, the most important first. With too few tasks,
 * nothing: then it is too early to tell.
 */
export function talksOf(memory: MathsMemory, days: Days, course: Course, today: string, language: Language): Talk[] {
  const topics = byTopic(days, datesUpTo(today, TALK_DAYS));
  const all = [...topics.values()].reduce(add, none());
  const total = totalOf(all);
  if (total < ENOUGH) return [];
  const talks: Talk[] = [];
  const clicked = endedAs(all, 'clicked');
  if (clicked >= total * MANY_CLICKS) {
    // An easier start is to let a topic that is not among the first rest a while.
    const most = mostOf(topics, 'clicked', OFTEN);
    const easier = most && SKILLS.some((skill) => skill.topic === most[0] && skill.stage > 1 && course.installed.has(skill.id)) ? most[0] : null;
    talks.push({ kind: 'clicked', topic: easier, count: clicked, total });
  }
  const about = (kind: Talk['kind'], found: [TopicId, number, number] | null): void => {
    if (found && talks.length < MOST_TALKS && !talks.some(({ topic }) => topic === found[0])) talks.push({ kind, topic: found[0], count: found[1], total: found[2], example: kind === 'good' ? undefined : exampleIn(found[0], memory, course, language) });
  };
  about('shown', mostOf(topics, 'shown', OFTEN));
  const good = [...topics].filter(([, counts]) => totalOf(counts) >= ENOUGH_GOOD && endedAs(counts, 'alone') >= totalOf(counts) * GOOD_SHARE);
  about('good', mostOf(new Map(good), 'alone', 0));
  if (talks.length < 2) about('helped', mostOf(new Map([...topics].filter(([topic]) => !talks.some((talk) => talk.topic === topic))), 'helped', OFTEN));
  return talks;
}

export interface Named {
  id: SkillId;
  name: string;
}

export interface Resting {
  why: 'early' | 'tired';
  topic: TopicId;
  skills: readonly Named[];
  /** The strands it waits for, when it is early. */
  behind: readonly Strand[];
  /** All of them stick already. */
  known: boolean;
}

export interface StrandView {
  strand: Strand;
  /** From 1 to 4. */
  stage: number;
  /** Everything that is not turned off sticks. */
  done: boolean;
  off: boolean;
  /** What is practised at this stage now, with one example. */
  now: (Named & { example: string }) | null;
  /** Nothing of it has been tried. */
  untried: boolean;
  good: readonly Named[];
  needs: readonly Named[];
  next: readonly Named[];
  rests: readonly Resting[];
}

/** How far ahead of the others a strand may be, as `src/maths/memory.ts` has it. A test holds the two together. */
const AHEAD = 1;

/** Where each strand that has a game stands. */
export function strandsView(memory: MathsMemory, course: Course, language: Language): StrandView[] {
  const { installed, switches = {} } = course;
  const stages = stagesOf(memory, course);
  const open = new Set(openSkills(memory, course));
  const rests = resting(memory, course);
  const named = ({ id, name }: Skill): Named => ({ id, name: name[language] });
  const sticks = (id: SkillId): boolean => skillProgress(memory, id).sticks;
  const met = (skill: Skill): boolean => [...skill.facts.keys()].some((fact) => memory.facts[fact]);
  const behind = ({ strand, stage }: Skill): Strand[] => STRANDS.filter((other) => other !== strand && stage > stages[other] + AHEAD);
  /** What would open now if the other strands were not behind. */
  const ready = (skill: Skill): boolean => skill.after.every((other) => !installed.has(other)
    || (switches[other] === false && skillOf(other).strand !== skill.strand) || isPassed(memory, other));

  return STRANDS.flatMap((strand): StrandView[] => {
    const here = SKILLS.filter((skill) => skill.strand === strand && installed.has(skill.id));
    if (here.length === 0) return [];
    const on = here.filter(({ id }) => switches[id] !== false);
    const groups = new Map<string, Resting & { skills: Named[] }>();
    const view = { good: [] as Named[], needs: [] as Named[], begun: [] as Named[], later: [] as Named[] };
    for (const skill of on) {
      const { id, topic } = skill;
      const why = open.has(id) ? rests.get(id) : switches[id] === undefined && behind(skill).length > 0 && ready(skill) ? 'early' : undefined;
      if (why) {
        const key = `${why} ${topic}`;
        let group = groups.get(key);
        if (!group) groups.set(key, group = { why, topic, skills: [], behind: why === 'early' ? behind(skill) : [], known: true });
        group.skills.push(named(skill));
        group.known &&= sticks(id);
      } else if (!open.has(id)) view.later.push(named(skill));
      else if (sticks(id)) view.good.push(named(skill));
      else if (met(skill)) view.needs.push(named(skill));
      else view.begun.push(named(skill));
    }
    const done = on.length > 0 && on.every(({ id }) => sticks(id));
    const stage = Math.min(4, stages[strand]);
    const usable = on.filter(({ id }) => open.has(id) && !rests.has(id) && !sticks(id));
    const now = usable.find((skill) => skill.stage === stage && met(skill)) ?? usable.find((skill) => skill.stage === stage) ?? usable[0];
    return [{
      strand, stage, done, off: on.length === 0,
      now: now ? { ...named(now), example: exampleOf(now.id, language) } : null,
      untried: !here.some(met),
      good: view.good, needs: view.needs, next: [...view.begun, ...view.later], rests: [...groups.values()],
    }];
  });
}

/** The topic's name, in this language. */
export const topicName = (topic: TopicId, language: Language): string => TOPICS[topic][language];
