import { defineGame } from '../contract';

export default defineGame({
  title: { nb: 'Ekkoloddet', en: 'Sonar' },
  goal: { nb: 'Finn vrakene på sjøkartet.', en: 'Find the wrecks on the sea chart.' },
  order: 80,
  skills: ['grid', 'steps', 'distance', 'axes'],
  levels: 20,
  load: () => import('./Play'),
});
