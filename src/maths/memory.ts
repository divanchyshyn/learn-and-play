import { hasEquations, makeProblem, SKILLS, skillOf } from './skills';
import { STRANDS } from './skill';
import type { Practice, Problem } from './problem';
import type { Rng } from './random';
import type { Skill, SkillId, Strand } from './skill';

/** How well one fact sticks. Counted in solved problems, never in minutes: speed does not matter. */
export interface FactMemory {
  /** 0 is difficult, 5 sticks firmly. */
  strength: number;
  /** The number of the problem when it was last solved. */
  last: number;
}

/** The latest answers in one skill. A task is one answer, however many problems of the skill were in it: they were right or wrong together. */
export interface SkillRecord {
  /** `1` for each that was right alone and `0` for each that was not, the latest last. At most `JUDGED`. */
  answers: string;
  /** It rests until this many tasks are done. 0 when it never has. */
  until: number;
  /** One up for each task that was right alone, and one down for each that was not. Never below 0 or above `MOST_POINTS`. */
  points: number;
  /** It has been shown well enough once. What builds on it may open, and that is never taken back. */
  passed: boolean;
}

export interface MathsMemory {
  /** Problems solved in total. */
  solved: number;
  /** Tasks done in total. One task may have several problems. */
  tasks: number;
  facts: Readonly<Record<string, FactMemory>>;
  /** Skills that have opened by themselves. They never close again, but they may rest. */
  opened: readonly SkillId[];
  /** What was not done alone, with the number of the task it was in. It comes back soon. */
  back: readonly (Practice & { task: number })[];
  recent: Readonly<Partial<Record<SkillId, SkillRecord>>>;
  /** The latest tasks of every kind, written as in `SkillRecord`. At most `LATELY`. */
  lately: string;
  /** From 0 to `MOST_RUSHED`: up for every click, and down for every answer that was thought about. */
  rushed: number;
}

/** An adult's choice per skill: true is always on, false is off, missing means the unlock order decides. */
export type SkillSwitches = Readonly<Partial<Record<SkillId, boolean>>>;

/** What can be learned here: the skills that some game or the Workshop practises, and what an adult has chosen. */
export interface Course {
  installed: ReadonlySet<SkillId>;
  switches?: SkillSwitches;
}

/**
 * How a task ended.
 *
 * - `alone`: right at the first try.
 * - `helped`: right after a mistake.
 * - `shown`: the game did it.
 * - `clicked`: wrong, and so quickly that it was not read. It says nothing about what the player knows.
 */
export type How = 'alone' | 'helped' | 'shown' | 'clicked';
export const HOWS: readonly How[] = ['alone', 'helped', 'shown', 'clicked'];

export interface Solved {
  problem: Practice;
  how: How;
}

const STRONGEST = 5;
/** From this strength a fact counts as known. */
const STICKS = 3;
/** Solved problems before a fact of each strength is due again. */
const PAUSE = [2, 4, 5, 20, 50, 120] as const;
/** So many facts must stick in each band, easy, middle and hard, or this share of a small band. */
const NEEDED_PER_BAND = 3;
const SHARE_NEEDED = 0.5;
const neededIn = (band: readonly string[]): number => Math.min(NEEDED_PER_BAND, Math.ceil(band.length * SHARE_NEEDED));
/** With this many difficult facts, no new ones are added. */
const ENOUGH_DIFFICULT = 6;

/** A skill rests for so many tasks when fewer than `ENOUGH_ALONE` of the latest `JUDGED` answers were right alone. */
const JUDGED = 10;
const ENOUGH_ALONE = 6;
export const RESTS = 30;

/** How likely it is that something comes back as the third task after the one it went wrong in, the fourth, and so on. */
const COMES_BACK = [0, 0, 0.4, 0.6, 0.8] as const;
/** So much can wait to come back. The oldest is then left to the rest of the memory. */
export const MOST_BACK = 16;

/**
 * So many points show that a skill is known, or known well enough to go on from. How much one answer says depends on how the
 * others go: somebody who gets nearly everything right shows it in three tasks, and somebody who is right half of the time needs more.
 * Of those who are right less often than `LEAST_SHARE`, nothing is believed: there a few right answers in a row are luck.
 */
const LEAST_SHARE = 0.45;
const NEEDED_POINTS: readonly { share: number; after: number; points: number }[] = [
  { share: 0.9, after: 10, points: 2 }, { share: 0.85, after: 8, points: 3 }, { share: 0.7, after: 12, points: 4 }, { share: LEAST_SHARE, after: 30, points: 5 },
];
/** Tasks that are looked at for this, and the fewest that say anything. */
export const LATELY = 40;
const FEWEST_LATELY = 8;
export const MOST_POINTS = 6;
/** With so many points a skill that has passed sticks. With fewer it is practised as one that is being learned. */
const STICKS_AT = 3;
/** Sorts that were right, one of them in the hardest third. */
const SORTS = 3;

export const MOST_RUSHED = 10;
/** While there are more clicks than this, no answer counts: what luck gets right must not open anything. */
const RUSHING = 5;

/** True while there are so many clicks that a right answer is most likely luck. */
export const isRushed = ({ rushed }: Pick<MathsMemory, 'rushed'>): boolean => rushed > RUSHING;

/** A strand may be so many stages ahead of the others. */
const AHEAD = 1;

export function emptyMemory(): MathsMemory {
  return { solved: 0, tasks: 0, facts: {}, opened: SKILLS.filter((skill) => skill.after.length === 0).map((skill) => skill.id), back: [], recent: {}, lately: '', rushed: 0 };
}

const isDue = (fact: FactMemory, solved: number): boolean => solved - fact.last >= PAUSE[fact.strength as 0]!;

function strengthAfter(before: FactMemory | undefined, how: Exclude<How, 'clicked'>, solved: number): number {
  if (how === 'shown') return Math.max(0, (before?.strength ?? 0) - 2);
  // Help shows that it can be done, not that it sticks.
  if (how === 'helped') return Math.max(1, (before?.strength ?? 0) - 1);
  if (!before) return STICKS - 1;
  // Solving the same thing twice in a row says nothing about remembering it.
  return isDue(before, solved) ? Math.min(STRONGEST, before.strength + 1) : before.strength;
}

const NO_RECORD: SkillRecord = { answers: '', until: 0, points: 0, passed: false };

const onesIn = (answers: string): number => {
  let ones = 0;
  for (let i = 0; i < answers.length; i += 1) if (answers[i] === '1') ones += 1;
  return ones;
};

function recordAfter(before: SkillRecord = NO_RECORD, alone: boolean, tasks: number): SkillRecord {
  const answers = (before.answers + (alone ? '1' : '0')).slice(-JUDGED);
  const points = alone ? Math.min(MOST_POINTS, before.points + 1) : Math.max(0, before.points - 1);
  if (answers.length === JUDGED && onesIn(answers) < ENOUGH_ALONE) return { ...before, answers: '', until: tasks + RESTS, points };
  return { ...before, answers, points };
}

/** Points that are needed now. Infinity when nothing can be told. */
function pointsNeeded(lately: string): number {
  const share = onesIn(lately) / Math.max(1, lately.length);
  return NEEDED_POINTS.find((level) => share >= level.share && lately.length >= level.after)?.points ?? Infinity;
}

/** Whether a skill has been shown well enough to go on from: by its facts, or by the latest tasks. */
function passes(memory: MathsMemory, id: SkillId, before: MathsMemory): boolean {
  const { lately, recent, facts } = memory;
  const enough = lately.length < FEWEST_LATELY || onesIn(lately) >= LEAST_SHARE * lately.length;
  if (!enough) return false;
  // Also what stuck before this task: a mistake now takes nothing back.
  if (sticksByFacts(memory, id) || sticksByFacts(before, id)) return true;
  const needed = pointsNeeded(lately);
  if ((recent[id]?.points ?? 0) < needed) return false;
  const { bands } = skillOf(id);
  const right = (fact: string): boolean => (facts[fact]?.strength ?? 0) >= STICKS - 1;
  return bands.at(-1)!.some(right) && bands.reduce((sum, band) => sum + band.filter(right).length, 0) >= Math.min(SORTS, needed);
}

/** True when what builds on it may open. */
export const isPassed = (memory: Pick<MathsMemory, 'facts' | 'recent'>, id: SkillId): boolean =>
  memory.recent[id]?.passed === true || sticksByFacts(memory, id);

/**
 * Which of these facts a mistake in the task is about. Somebody who missed one of five sums most likely missed the one that sticks
 * least, and the others are as they were. Without this, one lucky second try over a long way weakens all of it.
 */
function blamed(task: readonly Solved[], facts: MathsMemory['facts']): Solved | undefined {
  let [found, weakest]: [Solved | undefined, number] = [undefined, Infinity];
  for (const one of task) {
    if (one.how === 'alone' || one.how === 'clicked') continue;
    const strength = facts[one.problem.fact]?.strength ?? -1;
    if (strength <= weakest) [found, weakest] = [one, strength];
  }
  return found;
}

/** The memory after one task, with every problem in it. Of a task that was only clicked, it keeps nothing but that. */
export function remember(memory: MathsMemory, task: readonly Solved[], course: Course): MathsMemory {
  if (task.length === 0) return memory;
  const considered = task.filter(({ how }) => how !== 'clicked');
  const rushed = considered.length === 0 ? Math.min(MOST_RUSHED, memory.rushed + 1) : Math.max(0, memory.rushed - 1);
  if (considered.length === 0) return rushed === memory.rushed ? memory : { ...memory, rushed };

  const tasks = memory.tasks + 1;
  // Between many clicks a right answer is luck. It neither strengthens nor weakens anything until there are fewer of them.
  if (isRushed({ rushed })) return { ...memory, solved: memory.solved + considered.length, tasks, rushed };
  const facts = { ...memory.facts };
  const recent = { ...memory.recent };
  let { solved, back } = memory;
  const missed = blamed(considered, facts);
  const skills = new Map<SkillId, boolean>();
  for (const one of considered) {
    const { problem: { skill, fact }, how } = one;
    const before = facts[fact];
    solved += 1;
    skills.set(skill, (skills.get(skill) ?? true) && how === 'alone');
    if (how !== 'alone' && one !== missed) {
      if (before) facts[fact] = { strength: before.strength, last: solved };
      continue;
    }
    facts[fact] = { strength: strengthAfter(before, how as Exclude<How, 'clicked'>, solved - 1), last: solved };
    back = back.filter((item) => item.fact !== fact);
    if (how !== 'alone') back = [...back, { skill, fact, task: tasks }].slice(-MOST_BACK);
  }
  for (const [skill, alone] of skills) recent[skill] = recordAfter(recent[skill], alone, tasks);
  const lately = (memory.lately + (missed ? '0' : '1')).slice(-LATELY);
  const next = { ...memory, solved, tasks, facts, recent, lately, back, rushed };
  keepProgress(memory, next, considered);
  for (const skill of skills.keys()) {
    const record = recent[skill]!;
    if (!record.passed && passes(next, skill, memory)) recent[skill] = { ...record, passed: true };
  }
  return { ...next, opened: openedIn(next, course) };
}

/** What has opened, in the learning order. */
function openedIn(memory: MathsMemory, course: Course): readonly SkillId[] {
  const { lately } = memory;
  // One who guesses opens nothing, however long it goes on.
  if (lately.length >= FEWEST_LATELY && onesIn(lately) < LEAST_SHARE * lately.length) return memory.opened;
  const stages = stagesOf(memory, course);
  const opens = ({ strand, after }: Skill): boolean => after.every((other) => {
    if (!course.installed.has(other)) return true;
    // An adult who leaves out patterns does not leave out the tables with them.
    if (course.switches?.[other] === false && skillOf(other).strand !== strand) return true;
    return isPassed(memory, other);
  });
  const opened = SKILLS.filter((skill) =>
    memory.opened.includes(skill.id) || (course.installed.has(skill.id) && !isEarly(skill, stages) && opens(skill)));
  return opened.length === memory.opened.length ? memory.opened : opened.map(({ id }) => id);
}

export interface SkillProgress {
  /**
   * Facts that count towards sticking, and how many are needed. Hard facts also
   * count for the easier ones, but easy facts never make up for missing hard ones.
   */
  known: number;
  needed: number;
  /** Met, but not sticking yet. */
  difficult: number;
  sticks: boolean;
}

/** Counted once for each memory: it is asked for every skill after every task, and little changes in between. */
const counted = new WeakMap<MathsMemory['facts'], Map<SkillId, SkillProgress>>();
const ownersOf = new Map<string, SkillId[]>();
for (const { id, facts } of SKILLS) for (const fact of facts.keys()) ownersOf.set(fact, [...(ownersOf.get(fact) ?? []), id]);

/** Takes over what was counted for the skills this task did not touch. */
function keepProgress(before: MathsMemory, after: MathsMemory, solved: readonly Solved[]): void {
  const kept = new Map(counted.get(before.facts));
  for (const { problem } of solved) for (const id of ownersOf.get(problem.fact) ?? []) kept.delete(id);
  counted.set(after.facts, kept);
}

const sticksByFacts = ({ facts }: Pick<MathsMemory, 'facts'>, id: SkillId): boolean => factProgress(facts, id).sticks;

/** How far the facts of a skill have come. It sticks by them, or by the latest tasks in it, whichever comes first. */
export function skillProgress({ facts, recent }: Pick<MathsMemory, 'facts' | 'recent'>, id: SkillId): SkillProgress {
  const progress = factProgress(facts, id);
  const record = recent[id];
  return !progress.sticks && record?.passed && record.points >= STICKS_AT ? { ...progress, sticks: true } : progress;
}

function factProgress(facts: MathsMemory['facts'], id: SkillId): SkillProgress {
  let known = counted.get(facts);
  if (!known) counted.set(facts, known = new Map<SkillId, SkillProgress>());
  let progress = known.get(id);
  if (!progress) known.set(id, progress = countProgress(facts, skillOf(id)));
  return progress;
}

function countProgress(facts: MathsMemory['facts'], { bands }: Skill): SkillProgress {
  let [known, needed, difficult, sticking] = [0, 0, 0, 0];
  // From the hardest: who knows 7 + 8 does not have to show 2 + 3 too.
  for (let i = bands.length - 1; i >= 0; i -= 1) {
    const band = bands[i]!;
    let [unsure, once, firm] = [0, 0, 0];
    for (const fact of band) {
      const met = facts[fact];
      if (!met) continue;
      if (met.strength < 2) unsure += 1;
      else if (met.strength < STICKS) once += 1;
      else firm += 1;
    }
    // Two different facts, right at once, show as much as one that was right again. But not beside mistakes.
    const shown = firm + (unsure > 0 ? 0 : once / 2);
    // One who guesses gets some of them right too, but more of them wrong.
    if (shown > unsure) sticking += shown;
    known += Math.min(neededIn(band), Math.floor(sticking));
    needed += neededIn(band);
    difficult += unsure;
  }
  return { known, needed, difficult, sticks: known === needed };
}

/** Where a strand is when everything in it sticks. */
const DONE = 5;
/** This share of the skills at a stage must have passed before the strand goes on: plus and minus are enough to leave the numbers to 20. */
const ENOUGH_PASSED = 0.4;
type Stages = Readonly<Record<Strand, number>>;

/**
 * Where each strand is: the first stage where fewer than two in five of its skills have passed. So it never falls back. Only skills that are installed count,
 * and a strand that has none, or that an adult has turned off, is done.
 */
export function stagesOf(memory: Pick<MathsMemory, 'facts' | 'recent'>, { installed, switches = {} }: Course): Stages {
  const stages = { number: DONE, space: DONE, pattern: DONE };
  for (const strand of STRANDS) {
    const [all, sticking] = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
    for (const skill of SKILLS) {
      if (skill.strand !== strand || !installed.has(skill.id) || switches[skill.id] === false) continue;
      all[skill.stage]! += 1;
      if (isPassed(memory, skill.id)) sticking[skill.stage]! += 1;
    }
    for (let stage = 1; stage < DONE; stage += 1) {
      if (sticking[stage]! >= all[stage]! * ENOUGH_PASSED) continue;
      stages[strand] = stage;
      break;
    }
  }
  return stages;
}

const isEarly = ({ strand, stage }: Skill, stages: Stages): boolean => STRANDS.some((other) => other !== strand && stage > stages[other] + AHEAD);

/**
 * Why an open skill rests. `early`: its stage is too far ahead of another strand. `tired`: too much of it went wrong lately,
 * and what it builds on comes first. Nothing is lost, and what an adult has turned on never rests.
 */
export type Rest = 'early' | 'tired';

/** The open skills that rest now. */
export function resting(memory: MathsMemory, course: Course): ReadonlyMap<SkillId, Rest> {
  const stages = stagesOf(memory, course);
  return new Map(openSkills(memory, course).flatMap((id): [SkillId, Rest][] => {
    if (course.switches?.[id]) return [];
    if (isEarly(skillOf(id), stages)) return [[id, 'early']];
    return (memory.recent[id]?.until ?? 0) > memory.tasks ? [[id, 'tired']] : [];
  }));
}

/** Every skill that is open, also those that rest. */
export function openSkills({ opened }: Pick<MathsMemory, 'opened'>, { installed, switches = {} }: Course): SkillId[] {
  return SKILLS.filter(({ id }) => installed.has(id) && (switches[id] ?? opened.includes(id))).map(({ id }) => id);
}

export interface ChooseOptions {
  memory: MathsMemory;
  course: Course;
  /** The skills that fit the game. */
  skills: readonly SkillId[];
  count: number;
  rng: Rng;
}

/** Every skill that cannot open before this one sticks, however far off. */
const leadsTo = new Map<SkillId, ReadonlySet<SkillId>>();
for (const { id } of [...SKILLS].reverse()) {
  leadsTo.set(id, new Set(SKILLS.filter(({ after }) => after.includes(id)).flatMap((next) => [next.id, ...leadsTo.get(next.id)!])));
}

/** How much more a skill is practised while it is learned than when it sticks. */
const LEARNING = 5;
/** One that is passed but does not stick yet is practised this share of it, while there is something that is not passed. */
const PASSED = 0.3;
/** So many are learned at once in a game. The others come now and then until it is their turn. */
const AT_ONCE = 2;
const REST = 1.4;
/** The oldest skill is practised this share of what the newest is. */
const OLDEST = 0.1;
/** How much more a skill is practised while something that builds on it is tired. */
const BACK_TO = 2;

/** Times ten, by ten and ten more are seen at once. They are not asked for any more when they stick. */
const SEEN_AT_ONCE: readonly SkillId[] = ['table10', 'divide10'];
const isSeenAtOnce = (fact: string): boolean => fact.endsWith('x10') || fact.endsWith(':10') || fact.endsWith('+10');

/** The skills to choose from: open, and not resting. A game can always be played, so there is always at least one. */
function usableIn({ memory, course, skills }: ChooseOptions, rests: ReadonlyMap<SkillId, Rest>): Skill[] {
  const open = openSkills(memory, course);
  const asked = SKILLS.filter(({ id }) => skills.includes(id));
  const usable = asked.filter(({ id }) => open.includes(id));
  const ready = usable.filter(({ id }) => !rests.has(id));
  const worth = ready.filter(({ id }) => !SEEN_AT_ONCE.includes(id) || !skillProgress(memory, id).sticks);
  if (worth.length > 0) return worth;
  if (ready.length > 0) return ready;
  // All of it rests: then the easiest there is.
  const lowest = Math.min(...usable.map(({ stage }) => stage));
  if (usable.length > 0) return usable.filter(({ stage }) => stage === lowest);
  const [first] = asked;
  if (!first) throw new RangeError('A game needs at least one skill');
  return [first];
}

/**
 * What to practise now, for the skills that are open and do not rest. What was not done alone comes back first, 3 to 6 tasks
 * later. Otherwise a skill is chosen, mostly one that does not stick yet, and among those that do, mostly the newest. So the
 * number of facts in a skill does not matter. Then a fact in it is chosen, mixing difficult, new and easy ones. No fact
 * comes twice unless there are too few. If none of the skills is open, it uses the first one in the learning order, so a
 * game can always be played.
 */
export const choosePractice = (options: ChooseOptions): Practice[] => choose(options, (skill, fact) => ({ skill, fact }));

/** The same as problems, for the skills that have equations. */
export const chooseProblems = (options: ChooseOptions): Problem[] =>
  choose({ ...options, skills: options.skills.filter(hasEquations) }, (skill, fact) => makeProblem(skill, options.rng, fact));

function choose<T>(options: ChooseOptions, make: (skill: SkillId, fact: string) => T): T[] {
  const { memory, course, count, rng } = options;
  const rests = resting(memory, course);
  const usable = usableIn(options, rests);
  const open = openSkills(memory, course);
  const goBackTo = new Set([...rests].flatMap(([id, why]) => (why === 'tired' ? skillOf(id).after : [])));

  const anyNew = usable.some(({ id }) => !isPassed(memory, id));
  const weights = new Map(usable.map((skill, i) => {
    const { sticks, known, needed } = skillProgress(memory, skill.id);
    if (sticks) return [skill, goBackTo.has(skill.id) ? LEARNING : OLDEST ** ((usable.length - 1 - i) / Math.max(1, usable.length - 1))];
    // First comes what is nearly learned, what opens the most, and what is oldest.
    const waiting = [...leadsTo.get(skill.id)!].filter((id) => course.installed.has(id) && !open.includes(id)).length;
    return [skill, LEARNING * (0.6 + known / needed) * (1 + Math.sqrt(waiting)) * (1 + 0.6 * (1 - i / usable.length)) * (anyNew && isPassed(memory, skill.id) ? PASSED : 1) * (goBackTo.has(skill.id) ? BACK_TO : 1)];
  }));
  const learned = usable.filter((skill) => !skillProgress(memory, skill.id).sticks).sort((a, b) => weights.get(b)! - weights.get(a)!);
  for (const skill of learned.slice(AT_ONCE)) if (!goBackTo.has(skill.id)) weights.set(skill, REST);

  const chosen = new Set<string>();
  const isRested = (fact: string): boolean => {
    const known = memory.facts[fact];
    return !known || memory.solved - known.last >= PAUSE[0];
  };
  const factsOf = new Map(usable.map((skill) => [skill, SEEN_AT_ONCE.includes(skill.id)
    ? [...skill.facts.keys()]
    : [...skill.facts.keys()].filter((fact) => !isSeenAtOnce(fact) || (memory.facts[fact]?.strength ?? 0) < STICKS)]));
  const made: T[] = [];
  const waiting = memory.back.filter(({ skill }) => usable.some(({ id }) => id === skill));
  const comesBack = (task: number): number => COMES_BACK[memory.tasks - task + made.length] ?? 1;
  /** What went wrong just now waits, but not when there is nothing else. */
  let patient = true;
  const isTooSoon = (fact: string): boolean => patient && waiting.some((item) => item.fact === fact && comesBack(item.task) === 0);
  const left = (skill: Skill): string[] => factsOf.get(skill)!.filter((fact) => !chosen.has(fact) && !isTooSoon(fact));

  const give = (skill: SkillId, fact: string) => {
    chosen.add(fact);
    made.push(make(skill, fact));
  };
  while (made.length < count) {
    const due = waiting.find(({ fact, task }) => {
      const chance = comesBack(task);
      return chance > 0 && !chosen.has(fact) && (chance === 1 || rng.chance(chance));
    });
    if (due) {
      give(due.skill, due.fact);
      continue;
    }
    const unused = usable.filter((skill) => left(skill).length > 0);
    if (unused.length === 0) {
      if (chosen.size === 0) patient = false;
      chosen.clear();
      continue;
    }
    const rested = unused.filter((skill) => left(skill).some(isRested));
    const skill = weighted(rng, (rested.length > 0 ? rested : unused).map((item) => ({ item, weight: weights.get(item)! })));
    const facts = left(skill).filter(isRested);
    give(skill.id, chooseFact(memory, skill, facts.length > 0 ? facts : left(skill), chosen, rng, !skillProgress(memory, skill.id).sticks));
  }
  return made;
}

function weighted<T>(rng: Rng, choices: readonly { item: T; weight: number }[]): T {
  let at = rng.next() * choices.reduce((sum, { weight }) => sum + weight, 0);
  return (choices.find(({ weight }) => (at -= weight) < 0) ?? choices[0]!).item;
}

/** One of these facts, which all belong to the skill. `chosen` are already in the same round. */
function chooseFact(memory: MathsMemory, skill: Skill, from: readonly string[], chosen: ReadonlySet<string>, rng: Rng, learning: boolean): string {
  const met = (fact: string): FactMemory | undefined => memory.facts[fact];
  const known = from.filter(met);
  const difficult = known.filter((fact) => met(fact)!.strength < 2);
  const firm = known.filter((fact) => met(fact)!.strength >= 2);
  const allDue = firm.filter((fact) => isDue(met(fact)!, memory.solved));
  // What the skill still lacks to stick: facts that are nearly known, from the hardest band that needs them.
  const nearly = [...skill.bands].reverse()
    .filter((band) => band.filter((fact) => (met(fact)?.strength ?? 0) >= STICKS).length < neededIn(band))
    .map((band) => allDue.filter((fact) => band.includes(fact) && met(fact)!.strength < STICKS))
    .find((facts) => facts.length > 0) ?? [];
  // New facts come from the easiest band where too few have been met. One is enough while all of them are right.
  const unseen = from.filter((fact) => !met(fact));
  const quick = pointsNeeded(memory.lately) <= 3;
  const lacking = skill.bands.find((band, i) => {
    // Somebody who is sure goes from the easiest right to the hardest.
    if (quick && i > 0 && i < skill.bands.length - 1) return false;
    const seen = band.filter((fact) => met(fact) || chosen.has(fact));
    const sure = i < skill.bands.length - 1 && seen.every((fact) => (met(fact)?.strength ?? 0) >= 2);
    return seen.length < (sure ? 1 : neededIn(band));
  });
  const ofBand = unseen.filter((fact) => lacking?.includes(fact));

  return rng.pick(weighted(rng, [
    { weight: 40, item: difficult },
    { weight: learning ? 60 : 0, item: nearly },
    { weight: learning ? 10 : 35, item: allDue },
    { weight: difficult.length >= ENOUGH_DIFFICULT ? 0 : ofBand.length > 0 ? 35 : 10, item: ofBand.length > 0 ? ofBand : unseen },
    { weight: 5, item: firm.filter((fact) => !allDue.includes(fact)) },
  ].filter(({ item, weight }) => item.length > 0 && weight > 0)));
}
