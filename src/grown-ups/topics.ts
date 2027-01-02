import type { Language } from '../language';
import { createRng, hasEquations, isPassed, makeProblem, openSkills, problemText, resting, skillOf, skillProgress, SKILLS, TOPICS } from '../maths';
import type { Course, MathsMemory, Rest, SkillId, TopicId } from '../maths';
import { WORDS } from './words';

/** `auto` lets the learning order decide. `mixed` is only there when a file says so. */
export type Choice = 'auto' | 'on' | 'off' | 'mixed';

export interface SkillView {
  id: SkillId;
  name: string;
  open: boolean;
  /** From 0 to 1. */
  share: number;
  status: string;
  /** Problems that are difficult now, such as `7 × 8`. */
  difficult: readonly string[];
}

export interface TopicView {
  id: TopicId;
  title: string;
  choice: Choice;
  status: string;
  share: number;
  skills: readonly SkillView[];
}

const MOST_EXAMPLES = 4;

/** One example of a fact, without the result. The same one every time. */
const example = (id: SkillId, fact: string): string => problemText({ ...makeProblem(id, createRng(fact), fact), missing: 'c' }).replace(/ [=≈] \?.*$/, '');

function viewOf(id: SkillId, memory: MathsMemory, { installed }: Course, open: boolean, rest: Rest | undefined, language: Language): SkillView {
  const t = WORDS[language].skill;
  const { name, after, facts } = skillOf(id);
  const { known, needed, sticks } = skillProgress(memory, id);
  const met = [...facts.keys()].filter((fact) => memory.facts[fact]);
  const waiting = after.filter((other) => installed.has(other) && !isPassed(memory, other)).map((other) => skillOf(other).name[language]);
  const status = sticks ? t.sticks
    : rest ? t[rest]
      : met.length > 0 ? t.some(known, needed)
        : open ? t.open
          : waiting.length > 0 ? t.waits(waiting) : t.closed;
  return {
    id, name: name[language], open, status,
    share: sticks ? 1 : known / needed,
    // Without an equation there is nothing short to write.
    difficult: !hasEquations(id) ? [] : met.filter((fact) => memory.facts[fact]!.strength < 2).slice(0, MOST_EXAMPLES).map((fact) => example(id, fact)),
  };
}

/** Every topic that some game practises, with what the player can do, in the order they are learned. */
export function topicsOf(memory: MathsMemory, course: Course, language: Language): readonly TopicView[] {
  const t = WORDS[language];
  const { installed, switches = {} } = course;
  const open = new Set(openSkills(memory, course));
  const rests = resting(memory, course);
  return (Object.keys(TOPICS) as TopicId[]).flatMap((id) => {
    const members = SKILLS.filter((skill) => skill.topic === id && installed.has(skill.id));
    if (members.length === 0) return [];
    const skills = members.map((skill) => viewOf(skill.id, memory, course, open.has(skill.id), rests.get(skill.id), language));
    const chosen = new Set(members.map((skill) => switches[skill.id]));
    const [only] = chosen;
    const choice = chosen.size > 1 ? 'mixed' : only === undefined ? 'auto' : only ? 'on' : 'off';
    const sticking = skills.filter(({ share }) => share === 1).length;
    return {
      id, title: TOPICS[id][language], choice, skills,
      share: skills.reduce((sum, { share }) => sum + share, 0) / skills.length,
      status: choice === 'off' ? t.topic.off
        : sticking === skills.length ? t.topic.sticks
          : !skills.some((skill) => skill.open) ? t.topic.later : t.skill.some(sticking, skills.length),
    };
  });
}
