import { practised } from '../skill';
import type { Skill } from '../skill';

/** Both sides of a balance, 8 + ? = 5 + 6, for `fishing`. Whoever builds the game may change the facts, and nothing else. */
export const BALANCE: readonly Skill[] = [
  practised({ id: 'balance20', topic: 'balance', strand: 'number', stage: 2, name: { nb: 'Like mye på begge sider, til 20', en: 'The same on both sides, to 20' }, after: ['bonds20', 'plus20'] }, [
    'same-number', 'one-more', 'two-more', 'to-10', 'over-10', 'far-apart', 'any',
  ]),
];
