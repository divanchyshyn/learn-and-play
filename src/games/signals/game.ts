import { defineGame } from '../contract';
import { LEVELS, SKILLS_USED } from './rules';

export default defineGame({
  title: { nb: 'Signalmasten', en: 'Signal mast' },
  goal: { nb: 'Følg mønsteret og send signalet.', en: 'Follow the pattern and send the signal.' },
  order: 80,
  skills: SKILLS_USED,
  levels: LEVELS,
  // The line is looked along, and two places are filled.
  worth: 1.2,
  load: () => import('./Play'),
});
