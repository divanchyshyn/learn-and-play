import { defineGame } from '../contract';
import { SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Hvelvet', en: 'Vault' },
  goal: { nb: 'Finn koden som åpner døra.', en: 'Find the code that opens the door.' },
  order: 40,
  skills: SKILLS_USED,
  levels: 20,
  // Many clues are read for one code.
  worth: 1.2,
  load: () => import('./Play'),
});
