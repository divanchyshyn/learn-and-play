import { defineGame } from '../contract';
import { SKILLS } from './rules';

export default defineGame({
  title: { nb: 'Stabelen', en: 'The stack' },
  goal: { nb: 'Bygg med containere, og tell dem.', en: 'Build with containers, and count them.' },
  order: 55,
  skills: SKILLS,
  levels: 12,
  load: () => import('./Play'),
});
