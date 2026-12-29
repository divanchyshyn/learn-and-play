import { SKILLS, makeProblem, skillOf } from './skills';
import type { Problem } from './problem';
import type { Rng } from './random';
import type { Skill, SkillId } from './skills';

/** How well one fact sticks. Counted in solved problems, never in minutes: speed does not matter. */
export interface FactMemory {
  /** 0 is difficult, 5 sticks firmly. */
  strength: number;
  /** The number of the problem when it was last solved. */
  last: number;
}

export interface MathsMemory {
  /** Problems solved in total. */
  solved: number;
  facts: Readonly<Record<string, FactMemory>>;
  /** Skills that have opened by themselves. They never close again. */
  opened: readonly SkillId[];
}

/** An adult's choice per skill: true is always on, false is off, missing means the unlock order decides. */
export type SkillSwitches = Readonly<Partial<Record<SkillId, boolean>>>;

export interface Solved {
  problem: Problem;
  /** Solved without a mistake or a hint. Only decides what is practised next, never what is paid. */
  firstTry: boolean;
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

export function emptyMemory(): MathsMemory {
  return { solved: 0, facts: {}, opened: SKILLS.filter((skill) => skill.after.length === 0).map((skill) => skill.id) };
}

const isDue = (fact: FactMemory, solved: number): boolean => solved - fact.last >= PAUSE[fact.strength as 0]!;

/** The memory after a problem is solved. */
export function remember(memory: MathsMemory, { problem, firstTry }: Solved): MathsMemory {
  const before = memory.facts[problem.fact];
  let strength: number;
  if (!before) strength = firstTry ? STICKS - 1 : 0;
  else if (!firstTry) strength = Math.max(0, before.strength - 2);
  // Solving the same thing twice in a row says nothing about remembering it.
  else strength = isDue(before, memory.solved) ? Math.min(STRONGEST, before.strength + 1) : before.strength;

  const solved = memory.solved + 1;
  const next = { ...memory, solved, facts: { ...memory.facts, [problem.fact]: { strength, last: solved } } };
  const opened = SKILLS.filter((skill) => next.opened.includes(skill.id) || skill.after.every((id) => skillProgress(next, id).sticks));
  return { ...next, opened: opened.map((skill) => skill.id) };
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

export function skillProgress(memory: MathsMemory, id: SkillId): SkillProgress {
  const { bands } = skillOf(id);
  const count = (facts: readonly string[], fits: (strength: number) => boolean): number =>
    facts.filter((fact) => memory.facts[fact] && fits(memory.facts[fact].strength)).length;
  let [known, needed, difficult, sticking] = [0, 0, 0, 0];
  // From the hardest: who knows 7 + 8 does not have to show 2 + 3 too.
  for (const band of [...bands].reverse()) {
    const unsure = count(band, (strength) => strength < 2);
    // Two different facts, right at once, show as much as one that was right again. But not beside mistakes.
    const shown = count(band, (strength) => strength >= STICKS) + (unsure > 0 ? 0 : count(band, (strength) => strength === 2) / 2);
    // One who guesses gets some of them right too, but more of them wrong.
    if (shown > unsure) sticking += shown;
    known += Math.min(neededIn(band), Math.floor(sticking));
    needed += neededIn(band);
    difficult += unsure;
  }
  return { known, needed, difficult, sticks: known === needed };
}

export function openSkills(memory: MathsMemory, switches: SkillSwitches = {}): SkillId[] {
  return SKILLS.filter((skill) => switches[skill.id] ?? memory.opened.includes(skill.id)).map((skill) => skill.id);
}

export interface ChooseOptions {
  memory: MathsMemory;
  switches?: SkillSwitches;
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

/**
 * Problems for the skills that are open. First a skill is chosen, mostly one
 * that does not stick yet, and among those that do, mostly the newest. So the
 * number of facts in a skill does not matter. Then a fact in it is chosen, mixing
 * difficult, new and easy ones. No fact comes twice unless there are too few. If none of the
 * skills is open, it uses the first one in the learning order, so a game can
 * always be played.
 */
export function chooseProblems({ memory, switches = {}, skills, count, rng }: ChooseOptions): Problem[] {
  if (skills.length === 0) throw new RangeError('A game needs at least one skill');
  const open = openSkills(memory, switches);
  let usable = SKILLS.filter((skill) => skills.includes(skill.id) && open.includes(skill.id));
  if (usable.length === 0) usable = SKILLS.filter((skill) => skills.includes(skill.id)).slice(0, 1);

  const progress = new Map(usable.map((skill) => [skill, skillProgress(memory, skill.id)]));
  const weights = new Map(usable.map((skill, i) => {
    const { sticks, known, needed } = progress.get(skill)!;
    if (sticks) return [skill, OLDEST ** ((usable.length - 1 - i) / Math.max(1, usable.length - 1))];
    // First comes what is nearly learned, what opens the most, and what is oldest.
    const waiting = [...leadsTo.get(skill.id)!].filter((id) => !open.includes(id)).length;
    return [skill, LEARNING * (0.6 + known / needed) * (1 + Math.sqrt(waiting) / 2) * (1 + 0.6 * (1 - i / usable.length))];
  }));
  const learned = usable.filter((skill) => !progress.get(skill)!.sticks).sort((a, b) => weights.get(b)! - weights.get(a)!);
  for (const skill of learned.slice(AT_ONCE)) weights.set(skill, REST);

  const chosen = new Set<string>();
  const isRested = (fact: string): boolean => {
    const known = memory.facts[fact];
    return !known || memory.solved - known.last >= PAUSE[0];
  };
  const left = (skill: Skill): string[] => [...skill.facts.keys()].filter((fact) => !chosen.has(fact));

  const problems: Problem[] = [];
  while (problems.length < count) {
    const unused = usable.filter((skill) => left(skill).length > 0);
    if (unused.length === 0) {
      chosen.clear();
      continue;
    }
    const rested = unused.filter((skill) => left(skill).some(isRested));
    const skill = weighted(rng, (rested.length > 0 ? rested : unused).map((item) => ({ item, weight: weights.get(item)! })));
    const facts = left(skill).filter(isRested);
    const fact = chooseFact(memory, skill, facts.length > 0 ? facts : left(skill), chosen, rng, !progress.get(skill)!.sticks);
    chosen.add(fact);
    problems.push(makeProblem(skill.id, rng, fact));
  }
  return problems;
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
