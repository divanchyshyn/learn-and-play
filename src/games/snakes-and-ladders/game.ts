import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Slanger og stiger', en: 'Snakes and ladders' },
  goal: { nb: 'Velg pluss eller minus for to tall, sett flagget, og kom først til toppen.', en: 'Choose plus or minus for two numbers, place the flag, and be first to the top.' },
  order: 60,
  skills: SKILLS_USED,
  levels: 20,
  // A turn has two sums, and is paid as one task.
  paid: 1,
  // A turn takes twice as long as a task in the other games. It still never pays as two sums do.
  worth: 1.5,
  load: () => import('./Play'),
});
