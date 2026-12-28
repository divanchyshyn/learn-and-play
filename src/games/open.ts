import { skillOf } from '../maths';
import type { Problem, SkillId } from '../maths';

export type Choose = (count: number, skills?: readonly SkillId[]) => readonly Problem[];

/** Always there, so that asking for a closed skill gives this one. */
const ALWAYS: SkillId = 'bonds20';

/**
 * Whether a skill is open for the player. For a game that fills in numbers of
 * its own around a problem, so that they are at the player's level.
 * `choose` never gives a closed skill while an open one is asked for too.
 */
export const isOpen = (choose: Choose, id: SkillId): boolean =>
  // More than all the facts of the easy one, so that the other must come.
  choose(skillOf(ALWAYS).facts.size + 1, [ALWAYS, id]).some(({ skill }) => skill === id);
