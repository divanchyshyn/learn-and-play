import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: 'Roveren',
  goal: 'Kom fram med akkurat nok strøm.',
  order: 30,
  skills: SKILLS_USED,
  levels: 20,
  load: () => import('./Play'),
});
