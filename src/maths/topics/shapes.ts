import { practised } from '../skill';
import type { Skill } from '../skill';

/** Shapes, for `plates`. Whoever builds the game may change the facts, and nothing else. */
export const SHAPES: readonly Skill[] = [
  practised({ id: 'shapes', topic: 'shapes', strand: 'space', stage: 1, name: { nb: 'Kjenne formene', en: 'Know the shapes' }, after: [] }, [
    'circle', 'square', 'triangle', 'rectangle', 'turned-square',
    'turned-triangle', 'turned-rectangle', 'four-corners', 'pentagon', 'hexagon',
    'octagon', 'square-corners', 'square-triangle', 'equal-triangle', 'rhombus',
  ]),
  practised({ id: 'compose', topic: 'shapes', strand: 'space', stage: 1, name: { nb: 'Fylle en form', en: 'Fill a shape' }, after: ['shapes'] }, [
    'two-squares', 'two-triangles', 'two-mixed', 'three-squares', 'three-mixed', 'one-turned', 'slanted', 'four', 'five',
  ]),
  practised({ id: 'mirror', topic: 'shapes', strand: 'space', stage: 2, name: { nb: 'Speile', en: 'Mirror' }, after: ['compose'] }, [
    'upright', 'lying', 'one-step', 'two-steps', 'slanted', 'slanted-steps',
  ]),
  practised({ id: 'parts', topic: 'shapes', strand: 'space', stage: 2, name: { nb: 'Halve og kvarte', en: 'Halves and quarters' }, after: ['compose'] }, [
    'half-square', 'half-rectangle', 'equal-halves', 'half-circle', 'quarter-square', 'quarter-circle', 'equal-quarters', 'thirds', 'three-quarters',
  ]),
  practised({ id: 'area', topic: 'shapes', strand: 'space', stage: 3, name: { nb: 'Areal i ruter', en: 'Area in squares' }, after: ['parts'] }, [
    'two-rows', 'small', 'make', 'rows-of-5', 'high', 'corner-off', 'edges-only', 'two-rectangles', 'large',
  ]),
];
