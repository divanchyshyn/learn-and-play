import { createRng, makeProblem, openSkills, problemText, skillOf, skillProgress, SKILLS, TOPICS } from '../maths';
import type { MathsMemory, SkillId, SkillSwitches, TopicId } from '../maths';

/** `auto` lets the learning order decide. `mixed` is only there when a file says so. */
export type Choice = 'auto' | 'on' | 'off' | 'mixed';

export interface SkillView {
  id: SkillId;
  name: string;
  open: boolean;
  /** From 0 to 1. */
  share: number;
  /** In Norwegian words. */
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
const listed = new Intl.ListFormat('nb', { type: 'conjunction' });

/** One example of a fact, without the result. The same one every time. */
const example = (id: SkillId, fact: string): string => problemText({ ...makeProblem(id, createRng(fact), fact), missing: 'c' }).replace(/ [=≈] \?.*$/, '');

function viewOf(id: SkillId, memory: MathsMemory, open: boolean): SkillView {
  const { name, after, facts } = skillOf(id);
  const { known, needed, sticks } = skillProgress(memory, id);
  const met = [...facts.keys()].filter((fact) => memory.facts[fact]);
  const waiting = after.filter((other) => !skillProgress(memory, other).sticks).map((other) => skillOf(other).name);
  const status = sticks ? 'Sitter'
    : met.length > 0 ? `${known} av ${needed} sitter`
      : open ? 'Ikke begynt'
        : waiting.length > 0 ? `Åpner når dette sitter: ${listed.format(waiting)}` : 'Ikke åpen';
  return {
    id, name, open, status,
    share: known / needed,
    difficult: met.filter((fact) => memory.facts[fact]!.strength < 2).slice(0, MOST_EXAMPLES).map((fact) => example(id, fact)),
  };
}

/** Every topic with what the player can do, in the order they are learned. */
export function topicsOf(memory: MathsMemory, switches: SkillSwitches): readonly TopicView[] {
  const open = new Set(openSkills(memory, switches));
  return (Object.keys(TOPICS) as TopicId[]).map((id) => {
    const members = SKILLS.filter((skill) => skill.topic === id);
    const skills = members.map((skill) => viewOf(skill.id, memory, open.has(skill.id)));
    const chosen = new Set(members.map((skill) => switches[skill.id]));
    const [only] = chosen;
    const choice = chosen.size > 1 ? 'mixed' : only === undefined ? 'auto' : only ? 'on' : 'off';
    const sticking = skills.filter(({ share }) => share === 1).length;
    return {
      id, title: TOPICS[id], choice, skills,
      share: skills.reduce((sum, { share }) => sum + share, 0) / skills.length,
      status: choice === 'off' ? 'Øves ikke'
        : sticking === skills.length ? 'Alt sitter'
          : !skills.some((skill) => skill.open) ? 'Åpner senere' : `${sticking} av ${skills.length} sitter`,
    };
  });
}
