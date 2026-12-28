import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: 'Brua',
  goal: 'Fyll åpningen, så lastebilen kommer over.',
  order: 20,
  skills: SKILLS_USED,
  levels: 20,
  load: () => import('./Play'),
});
