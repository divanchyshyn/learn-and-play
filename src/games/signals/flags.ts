/**
 * What is on each flag, as plain shapes on a cloth 10 wide and 8 high. The mast paints them on a canvas and the buttons draw
 * them as SVG, so that both always look the same. Every one has a shape of its own: colour is never the only sign.
 */
import type { Sign } from './rules';

export const CLOTH = { wide: 10, high: 8 } as const;

export type Shape = { points: readonly (readonly [number, number])[] } | { circle: readonly [x: number, y: number, r: number] };

export interface Design {
  field: string;
  ink: string;
  shapes: readonly Shape[];
}

const rect = (x: number, y: number, w: number, h: number): Shape => ({ points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });

const WHITE = '#ece7d8';
const BLACK = '#1a2126';

export const DESIGNS: Readonly<Record<Sign, Design>> = {
  stripe: { field: WHITE, ink: '#a8281b', shapes: [rect(0, 1.3, 10, 1.9), rect(0, 4.8, 10, 1.9)] },
  cross: { field: '#1c4d7d', ink: WHITE, shapes: [rect(4, 0, 2, 8), rect(0, 3, 10, 2)] },
  square: { field: '#e0a11f', ink: BLACK, shapes: [rect(3, 2, 4, 4)] },
  slash: { field: '#1d6249', ink: WHITE, shapes: [{ points: [[0, 8], [0, 5.9], [7.4, 0], [10, 0], [10, 2.1], [2.6, 8]] }] },
  dot: { field: BLACK, ink: WHITE, shapes: [{ circle: [5, 4, 2.3] }] },
};
