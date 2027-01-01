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

/** The latest answers in one skill. */
export interface SkillRecord {
  /** `1` for each that was right alone and `0` for each that was not, the latest last. At most `JUDGED`. */
  answers: string;
  /** It rests until this many tasks are done. 0 when it never has. */
  until: number;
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

export const MOST_RUSHED = 10;
/** While there are more clicks than this, no answer counts: what luck gets right must not open anything. */
const RUSHING = 5;

/** A strand may be so many stages ahead of the others. */
const AHEAD = 1;

export function emptyMemory(): MathsMemory {
  return { solved: 0, tasks: 0, facts: {}, opened: SKILLS.filter((skill) => skill.after.length === 0).map((skill) => skill.id), back: [], recent: {}, rushed: 0 };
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

function recordAfter(before: SkillRecord | undefined, alone: boolean, tasks: number): SkillRecord {
  const answers = ((before?.answers ?? '') + (alone ? '1' : '0')).slice(-JUDGED);
  if (answers.length === JUDGED && answers.split('1').length - 1 < ENOUGH_ALONE) return { answers: '', until: tasks + RESTS };
  return { answers, until: before?.until ?? 0 };
}

/** The memory after one task, with every problem in it. Of a task that was only clicked, it keeps nothing but that. */
export function remember(memory: MathsMemory, task: readonly Solved[], course: Course): MathsMemory {
  if (task.length === 0) return memory;
  const considered = task.filter(({ how }) => how !== 'clicked');
  const rushed = considered.length === 0 ? Math.min(MOST_RUSHED, memory.rushed + 1) : Math.max(0, memory.rushed - 1);
  if (considered.length === 0) return rushed === memory.rushed ? memory : { ...memory, rushed };

  const tasks = memory.tasks + 1;
  // Between many clicks a right answer is luck. It neither strengthens nor weakens anything until there are fewer of them.
  if (rushed > RUSHING) return { ...memory, solved: memory.solved + considered.length, tasks, rushed };
  const facts = { ...memory.facts };
  const recent = { ...memory.recent };
  let { solved, back } = memory;
  for (const { problem: { skill, fact }, how } of considered) {
    const strength = strengthAfter(facts[fact], how as Exclude<How, 'clicked'>, solved);
    solved += 1;
    facts[fact] = { strength, last: solved };
    recent[skill] = recordAfter(recent[skill], how === 'alone', tasks);
    back = back.filter((item) => item.fact !== fact);
    if (how !== 'alone') back = [...back, { skill, fact, task: tasks }].slice(-MOST_BACK);
  }
  const next = { ...memory, solved, tasks, facts, recent, back, rushed };
  keepProgress(memory, next, considered);
  return { ...next, opened: openedIn(next, course) };
}

/** What has opened, in the learning order. */
function openedIn(memory: MathsMemory, course: Course): readonly SkillId[] {
  const stages = stagesOf(memory, course);
  const opens = ({ strand, after }: Skill): boolean => after.every((other) => {
    if (!course.installed.has(other)) return true;
    // An adult who leaves out patterns does not leave out the tables with them.
    if (course.switches?.[other] === false && skillOf(other).strand !== strand) return true;
    return skillProgress(memory, other).sticks;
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

export function skillProgress({ facts }: Pick<MathsMemory, 'facts'>, id: SkillId): SkillProgress {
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
type Stages = Readonly<Record<Strand, number>>;

/**
 * Where each strand is: the first stage where fewer than half of its skills stick. Only skills that are installed count,
 * and a strand that has none, or that an adult has turned off, is done.
 */
export function stagesOf(memory: Pick<MathsMemory, 'facts'>, { installed, switches = {} }: Course): Stages {
  const stages = { number: DONE, space: DONE, pattern: DONE };
  for (const strand of STRANDS) {
    const [all, sticking] = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
    for (const skill of SKILLS) {
      if (skill.strand !== strand || !installed.has(skill.id) || switches[skill.id] === false) continue;
      all[skill.stage]! += 1;
      if (skillProgress(memory, skill.id).sticks) sticking[skill.stage]! += 1;
    }
    for (let stage = 1; stage < DONE; stage += 1) {
      if (sticking[stage]! * 2 >= all[stage]!) continue;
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

  const weights = new Map(usable.map((skill, i) => {
    const { sticks, known, needed } = skillProgress(memory, skill.id);
    if (sticks) return [skill, goBackTo.has(skill.id) ? LEARNING : OLDEST ** ((usable.length - 1 - i) / Math.max(1, usable.length - 1))];
    // First comes what is nearly learned, what opens the most, and what is oldest.
    const waiting = [...leadsTo.get(skill.id)!].filter((id) => course.installed.has(id) && !open.includes(id)).length;
    return [skill, LEARNING * (0.6 + known / needed) * (1 + Math.sqrt(waiting) / 2) * (1 + 0.6 * (1 - i / usable.length)) * (goBackTo.has(skill.id) ? BACK_TO : 1)];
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
  const lacking = skill.bands.find((band, i) => {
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
