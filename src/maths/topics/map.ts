import { practised } from '../skill';
import type { Skill } from '../skill';

/** Maps and directions, for `sonar`. What each fact is, is in `src/games/sonar/rules.ts`. From easy to hard. */
export const MAP: readonly Skill[] = [
  practised({ id: 'grid', topic: 'map', strand: 'space', stage: 1, name: { nb: 'Finne ruta på kartet', en: 'Find the square on the map' }, after: [] }, [
    'corner', 'first-column', 'first-row', 'near', 'last-column', 'last-row',
    'same', 'middle', 'one-east', 'one-north', 'east', 'north',
    'late-letter', 'high-number', 'apart', 'apart-east', 'apart-north', 'far',
  ]),
  practised({ id: 'steps', topic: 'map', strand: 'space', stage: 2, name: { nb: 'Øst, vest, nord og sør', en: 'East, west, north and south' }, after: ['grid'] }, [
    'north', 'south', 'east', 'west', 'north-east', 'south-east', 'north-west', 'south-west', 'three-legs', 'way-back',
  ]),
  practised({ id: 'distance', topic: 'map', strand: 'space', stage: 3, name: { nb: 'Hvor mange ruter unna', en: 'How many squares away' }, after: ['steps'] }, [
    'one-row', 'one-column', 'two-near', 'one-far', 'three-near', 'three-far',
  ]),
  practised({ id: 'axes', topic: 'map', strand: 'space', stage: 3, name: { nb: 'Koordinater med x og y', en: 'Coordinates with x and y' }, after: ['steps'] }, [
    'same', 'small', 'on-x', 'on-y', 'middle', 'x-larger', 'y-larger', 'large',
  ]),
];
