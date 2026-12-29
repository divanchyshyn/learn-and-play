import type { Text } from '../language';

/** Paint the harbour has. A vehicle leaves the slip in one of them, and the others can be bought. */
export const PAINTS = [
  { id: 'red', name: { nb: 'Rød', en: 'Red' }, colour: '#96291d' },
  { id: 'blue', name: { nb: 'Blå', en: 'Blue' }, colour: '#1c4a75' },
  { id: 'green', name: { nb: 'Grønn', en: 'Green' }, colour: '#22594a' },
  { id: 'yellow', name: { nb: 'Gul', en: 'Yellow' }, colour: '#d0981c' },
  { id: 'white', name: { nb: 'Hvit', en: 'White' }, colour: '#e2e0d6' },
  { id: 'grey', name: { nb: 'Grå', en: 'Grey' }, colour: '#3d474d' },
] as const satisfies readonly { id: string; name: Text; colour: string }[];

export type Paint = (typeof PAINTS)[number];
export type PaintId = Paint['id'];

export const paintOf = (id: string | undefined): Paint | undefined => PAINTS.find((paint) => paint.id === id);
