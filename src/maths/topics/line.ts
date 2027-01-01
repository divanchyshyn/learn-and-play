import { practised } from '../skill';
import type { Skill } from '../skill';

/** The number line, for `catapult`. Whoever builds the game may change the facts, and nothing else. */
export const LINE: readonly Skill[] = [
  practised({ id: 'line20', topic: 'line', strand: 'number', stage: 1, name: { nb: 'Tallinja til 20', en: 'Number line to 20' }, after: [] }, [
    'ends', 'middle', 'by-10', 'by-5', 'low', 'high', 'below-10', 'above-10',
  ]),
  practised({ id: 'line100', topic: 'line', strand: 'number', stage: 2, name: { nb: 'Tallinja til 100', en: 'Number line to 100' }, after: ['line20'] }, [
    'ends', 'middle', 'tens', 'quarters', 'by-ten', 'fives', 'low', 'high', 'any',
  ]),
];
