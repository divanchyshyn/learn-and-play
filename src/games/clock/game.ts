import { defineGame } from '../contract';
import { SKILLS } from './rules';

export default defineGame({
  title: { nb: 'Fergeklokka', en: 'The ferry clock' },
  goal: { nb: 'Still klokka, så ferga går.', en: 'Set the clock, and the ferry leaves.' },
  order: 70,
  skills: SKILLS,
  levels: 12,
  load: () => import('./Play'),
});
