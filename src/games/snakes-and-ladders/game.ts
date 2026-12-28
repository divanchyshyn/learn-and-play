import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: 'Slanger og stiger',
  goal: 'Velg pluss eller minus, og kom først til toppen.',
  order: 60,
  skills: SKILLS_USED,
  levels: 20,
  // One turn is a small task.
  paid: 1,
  load: () => import('./Play'),
});
