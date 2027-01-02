import { practised } from '../skill';
import type { Skill } from '../skill';

/** Patterns, for `signals`. Whoever builds the game may change the facts, and nothing else. */
export const PATTERNS: readonly Skill[] = [
  practised({ id: 'repeat', topic: 'patterns', strand: 'pattern', stage: 1, name: { nb: 'Gå videre med et mønster', en: 'Go on with a pattern' }, after: [] }, [
    'ab', 'aab', 'abb', 'abc', 'aabb', 'abac', 'abbc', 'aabc', 'abcc', 'abcd', 'ab-gap', 'aab-gap', 'abb-gap', 'abc-gap',
  ]),
  practised({ id: 'fault', topic: 'patterns', strand: 'pattern', stage: 2, name: { nb: 'Finne feilen i et mønster', en: 'Find the fault in a pattern' }, after: ['repeat'] }, [
    'ab', 'abc', 'aab', 'abb', 'aabb', 'abbc',
  ]),
  practised({ id: 'skip2', topic: 'patterns', strand: 'pattern', stage: 2, name: { nb: 'Telle med 2 om gangen', en: 'Count in 2s' }, after: ['repeat'] }, [
    'from-0', 'to-10', 'to-20', 'over-20', 'gap', 'down',
  ]),
  practised({ id: 'skip10', topic: 'patterns', strand: 'pattern', stage: 2, name: { nb: 'Telle med 10 om gangen', en: 'Count in 10s' }, after: ['repeat'] }, [
    'from-0', 'to-50', 'to-100', 'gap', 'from-any', 'down',
  ]),
  practised({ id: 'skip5', topic: 'patterns', strand: 'pattern', stage: 2, name: { nb: 'Telle med 5 om gangen', en: 'Count in 5s' }, after: ['repeat'] }, [
    'from-0', 'to-20', 'to-50', 'over-50', 'gap', 'down',
  ]),
  practised({ id: 'grow', topic: 'patterns', strand: 'pattern', stage: 3, name: { nb: 'Mønstre som vokser', en: 'Patterns that grow' }, after: ['skip2', 'skip5'] }, [
    'by-3', 'by-4', 'down', 'gap', 'step-grows', 'doubles', 'two-steps',
  ]),
];
