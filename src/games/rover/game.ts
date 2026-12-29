import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Roveren', en: 'Rover' },
  goal: { nb: 'Kom fram med akkurat nok strøm.', en: 'Arrive with exactly the right charge.' },
  order: 30,
  skills: SKILLS_USED,
  levels: 20,
  load: () => import('./Play'),
});
