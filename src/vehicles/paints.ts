/** Paint the harbour has. A vehicle leaves the slip in one of them, and the others can be bought. */
export const PAINTS = [
  { id: 'red', name: 'Rød', colour: '#96291d' },
  { id: 'blue', name: 'Blå', colour: '#1c4a75' },
  { id: 'green', name: 'Grønn', colour: '#22594a' },
  { id: 'yellow', name: 'Gul', colour: '#d0981c' },
  { id: 'white', name: 'Hvit', colour: '#e2e0d6' },
  { id: 'grey', name: 'Grå', colour: '#3d474d' },
] as const satisfies readonly { id: string; name: string; colour: string }[];

export type Paint = (typeof PAINTS)[number];
export type PaintId = Paint['id'];

export const paintOf = (id: string | undefined): Paint | undefined => PAINTS.find((paint) => paint.id === id);
