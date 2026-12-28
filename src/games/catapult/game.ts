import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: 'Katapulten',
  goal: 'Treff containerne.',
  order: 10,
  skills: SKILLS_USED,
  levels: 20,
  load: () => import('./Play'),
});
