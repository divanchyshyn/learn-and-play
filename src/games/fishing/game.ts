import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Tallfiske', en: 'Number fishing' },
  goal: { nb: 'Fang fisk som veier akkurat det havna vil ha.', en: 'Catch fish that weigh exactly what the harbour wants.' },
  order: 50,
  skills: SKILLS_USED,
  levels: 20,
  alike: 'sums',
  // Three fish that are cut come from one thought.
  paid: 2,
  load: () => import('./Play'),
});
