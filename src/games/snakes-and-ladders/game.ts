import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Slanger og stiger', en: 'Snakes and ladders' },
  goal: { nb: 'Velg pluss eller minus, og kom først til toppen.', en: 'Choose plus or minus, and be first to the top.' },
  order: 60,
  skills: SKILLS_USED,
  levels: 20,
  // Both dice are paid for, but no more: one turn is a small task.
  paid: 2,
  load: () => import('./Play'),
});
