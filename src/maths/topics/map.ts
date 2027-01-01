import { practised } from '../skill';
import type { Skill } from '../skill';

/** Maps and directions, for `sonar`. Whoever builds the game may change the facts, and nothing else. */
export const MAP: readonly Skill[] = [
  practised({ id: 'grid', topic: 'map', strand: 'space', stage: 1, name: { nb: 'Finne ruta på kartet', en: 'Find the square on the map' }, after: [] }, [
    'corner', 'edge', 'first-column', 'first-row', 'middle', 'far', 'large-chart',
  ]),
  practised({ id: 'steps', topic: 'map', strand: 'space', stage: 2, name: { nb: 'Øst, vest, nord og sør', en: 'East, west, north and south' }, after: ['grid'] }, [
    'east', 'north', 'west', 'south', 'north-east', 'south-east', 'north-west', 'south-west', 'three-legs',
  ]),
  practised({ id: 'distance', topic: 'map', strand: 'space', stage: 3, name: { nb: 'Hvor mange ruter unna', en: 'How many squares away' }, after: ['steps'] }, [
    'one-line', 'near', 'two-pings', 'far', 'two-far', 'three-pings',
  ]),
  practised({ id: 'axes', topic: 'map', strand: 'space', stage: 3, name: { nb: 'Koordinater med x og y', en: 'Coordinates with x and y' }, after: ['steps'] }, [
    'on-x', 'on-y', 'same', 'small', 'apart', 'large',
  ]),
];
