import type { SkillId } from '../maths';
import { games } from './registry';

/** The skills that the Workshop practises, and no game. */
export const IN_WORKSHOP = ['money100', 'money1000'] as const satisfies readonly SkillId[];

/** Every skill that can be practised here. The others are neither chosen nor shown, and hold nothing back, until a game lists them. */
export const INSTALLED: ReadonlySet<SkillId> = new Set<SkillId>([...IN_WORKSHOP, ...games.flatMap(({ skills }) => skills)]);
