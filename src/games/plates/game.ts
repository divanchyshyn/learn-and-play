import { defineGame } from '../contract';

export default defineGame({
  title: { nb: 'Platene', en: 'The plates' },
  goal: { nb: 'Tett hullene i skroget med stålplater.', en: 'Close the holes in the hull with steel plates.' },
  order: 52,
  // As in `rules.ts`, which is not loaded before the game is opened.
  skills: ['shapes', 'compose', 'mirror', 'parts', 'area'],
  levels: 12,
  // Plates are looked at one by one, turned and put.
  worth: 1.2,
  load: () => import('./Play'),
});
