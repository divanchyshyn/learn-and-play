import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: 'Hvelvet',
  goal: 'Finn koden som åpner døra.',
  order: 40,
  skills: SKILLS_USED,
  levels: 20,
  load: () => import('./Play'),
});
