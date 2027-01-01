import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Katapulten', en: 'Catapult' },
  goal: { nb: 'Treff containerne.', en: 'Hit the containers.' },
  order: 10,
  skills: SKILLS_USED,
  levels: 20,
  alike: 'sums',
  load: () => import('./Play'),
});
