import { defineGame } from '../../games/contract';

export default defineGame({
  title: { nb: 'Røret', en: 'Pipe' },
  goal: { nb: 'Finn lengden som mangler.', en: 'Find the length that is missing.' },
  order: 1000,
  skills: ['bonds20', 'bonds100', 'missing100'],
  levels: 3,
  load: () => import('./Play'),
});
