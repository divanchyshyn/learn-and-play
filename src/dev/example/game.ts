import { defineGame } from '../../games/contract';

export default defineGame({
  title: 'Røret',
  goal: 'Finn lengden som mangler.',
  order: 1000,
  skills: ['bonds20', 'bonds100', 'missing100'],
  levels: 3,
  load: () => import('./Play'),
});
