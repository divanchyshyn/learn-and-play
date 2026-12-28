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
const PAUSE = [2, 4, 8, 20, 50, 120] as const;
/** So many facts must stick in each band, easy, middle and hard, or this share of a small band. */
const NEEDED_PER_BAND = 3;
const SHARE_NEEDED = 0.6;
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
   * Facts that count towards sticking, and how many are needed. More easy facts
   * than needed do not make up for missing hard ones, so `known` stops at `needed`.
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
  let [known, needed, difficult] = [0, 0, 0];
  for (const band of bands) {
    known += Math.min(neededIn(band), count(band, (strength) => strength >= STICKS));
    needed += neededIn(band);
    difficult += count(band, (strength) => strength < 2);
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

/**
 * Problems for the skills that are open, mixing difficult, new and easy facts.
 * No fact comes twice unless there are too few. If none of the skills is open,
 * it uses the first one in the learning order, so a game can always be played.
 */
export function chooseProblems({ memory, switches = {}, skills, count, rng }: ChooseOptions): Problem[] {
  if (skills.length === 0) throw new RangeError('A game needs at least one skill');
  const open = openSkills(memory, switches);
  let usable = SKILLS.filter((skill) => skills.includes(skill.id) && open.includes(skill.id));
  if (usable.length === 0) usable = SKILLS.filter((skill) => skills.includes(skill.id)).slice(0, 1);

  // Practice goes first to skills that do not stick yet, so that the next ones open.
  const learning = new Set(usable.filter((skill) => !skillProgress(memory, skill.id).sticks));
  const isMet = (fact: string): boolean => memory.facts[fact] !== undefined || chosen.has(fact);
  /** The easiest band where too few facts have been met. */
  const lacking = (skill: Skill) => skill.bands.find((band) => band.filter(isMet).length < neededIn(band));
  const chosen = new Set<string>();
  const problems: Problem[] = [];
  while (problems.length < count) {
    const candidates = usable.flatMap((skill) =>
      [...skill.facts.keys()].filter((fact) => !chosen.has(fact)).map((fact) => ({ skill, fact, known: memory.facts[fact] })),
    );
    if (candidates.length === 0) {
      chosen.clear();
      continue;
    }
    const rested = candidates.filter(({ known }) => !known || memory.solved - known.last >= PAUSE[0]);
    const from = rested.length > 0 ? rested : candidates;

    const difficult = from.filter(({ known }) => known && known.strength < 2);
    const allDue = from.filter(({ known }) => known && known.strength >= 2 && isDue(known, memory.solved));
    const learningDue = allDue.filter(({ skill, known }) => learning.has(skill) && known!.strength < STICKS);
    const due = learningDue.length > 0 && rng.chance(0.7) ? learningDue : allDue;
    const easy = from.filter(({ known }) => known && known.strength >= 2 && !isDue(known, memory.solved));
    const unseen = from.filter(({ known }) => !known);
    const withNew = [...new Set(unseen.map(({ skill }) => skill))];
    const lackingNew = withNew.filter((skill) => learning.has(skill) && lacking(skill));
    const skill = withNew.length > 0 ? rng.pick(lackingNew.length > 0 ? lackingNew : withNew) : null;
    const band = skill && lacking(skill);
    const ofSkill = unseen.filter((candidate) => candidate.skill === skill);
    const ofBand = ofSkill.filter(({ fact }) => band?.includes(fact));
    const fresh = ofBand.length > 0 ? ofBand : ofSkill;

    const groups = [
      { weight: 40, items: difficult },
      { weight: 35, items: due },
      { weight: difficult.length >= ENOUGH_DIFFICULT ? 0 : 35, items: fresh },
      { weight: 5, items: easy },
    ].filter((group) => group.items.length > 0 && group.weight > 0);
    let at = rng.next() * groups.reduce((sum, group) => sum + group.weight, 0);
    const group = groups.find((candidate) => (at -= candidate.weight) < 0) ?? groups[0]!;
    const pick = rng.pick(group.items);
    chosen.add(pick.fact);
    problems.push(makeProblem(pick.skill.id, rng, pick.fact));
  }
  return problems;
}
