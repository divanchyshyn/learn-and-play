import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Brua', en: 'Bridge' },
  goal: { nb: 'Fyll åpningen, så lastebilen kommer over.', en: 'Fill the gap, so that the lorry gets across.' },
  order: 20,
  skills: SKILLS_USED,
  levels: 20,
  alike: 'sums',
  load: () => import('./Play'),
});
