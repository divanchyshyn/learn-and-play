import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: 'Tallfiske',
  goal: 'Fang fisk som veier akkurat det havna vil ha.',
  order: 50,
  skills: SKILLS_USED,
  levels: 20,
  // Three fish that are cut come from one thought.
  paid: 2,
  load: () => import('./Play'),
});
