import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Slanger og stiger', en: 'Snakes and ladders' },
  goal: { nb: 'Velg pluss eller minus, sett flagget, og kom først til toppen.', en: 'Choose plus or minus, place the flag, and be first to the top.' },
  order: 60,
  skills: SKILLS_USED,
  levels: 20,
  // A turn with equal parts has two problems. Both are paid for.
  paid: 2,
  load: () => import('./Play'),
});
