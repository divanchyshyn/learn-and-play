import { defineGame } from '../contract';

export default defineGame({
  title: { nb: 'Ekkoloddet', en: 'Sonar' },
  goal: { nb: 'Finn vrakene på sjøkartet.', en: 'Find the wrecks on the sea chart.' },
  order: 80,
  skills: ['grid', 'steps', 'distance', 'axes'],
  levels: 20,
  // One place is found sooner than most things are worked out.
  worth: 0.8,
  load: () => import('./Play'),
});
