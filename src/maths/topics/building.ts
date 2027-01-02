import { practised } from '../skill';
import type { Skill } from '../skill';

/** Building and picturing, for `stack`. Whoever builds the game may change the facts, and nothing else. */
export const BUILDING: readonly Skill[] = [
  practised({ id: 'build', topic: 'building', strand: 'space', stage: 1, name: { nb: 'Bygge etter en tegning', en: 'Build from a drawing' }, after: [] }, [
    'row', 'angle', 'tower', 'apart', 'stairs', 'corner', 'peak', 'diagonal', 'wall', 'tall', 'two-deep', 'winding', 'bridge', 'high-bridge', 'hidden',
  ]),
  practised({ id: 'cubes', topic: 'building', strand: 'space', stage: 2, name: { nb: 'Telle også det som er skjult', en: 'Count what is hidden too' }, after: ['build'] }, [
    'row', 'one-hidden', 'two-high', 'stairs', 'two-hidden', 'three-high', 'many-hidden',
  ]),
  practised({ id: 'views', topic: 'building', strand: 'space', stage: 3, name: { nb: 'Forfra, fra siden og ovenfra', en: 'From the front, the side and above' }, after: ['cubes'] }, [
    'front', 'above', 'side', 'front-above', 'front-side', 'all-three',
  ]),
  practised({ id: 'volume', topic: 'building', strand: 'space', stage: 4, name: { nb: 'Rader, kolonner og lag', en: 'Rows, columns and layers' }, after: ['views'] }, [
    'one-layer', 'two-layers', 'twos', 'fives', 'three-layers', 'any',
  ]),
];
