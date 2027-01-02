import type { Point } from '../../three/shapes';
import type { Stack } from './drawing';
import { orderOf } from './rules';
import { CELL } from './view';

/** Where one container is to be. `x` and `z` are metres to the right and towards the player from the middle, and `y` from the ground. */
export interface Placed {
  /** The same container from one picture to the next. */
  key: string;
  at: Point;
  /** Seconds before it sets off. */
  delay: number;
  /** It stands on the ship, and goes with it. */
  aboard: boolean;
}

/** The corner where x and z are largest points at the player. */
export const CORNER = -Math.PI / 4;
const [COS, SIN] = [Math.cos(CORNER), Math.sin(CORNER)];
export const fromGrid = (x: number, y: number, z: number): Point => [x * COS + z * SIN, y, z * COS - x * SIN];

interface Options {
  /** Names all of them anew, so that they are brought in again. */
  name?: string;
  /** Seconds from one to the next. */
  every?: number;
  wait?: number;
}

/** How far the layers are moved when they stand beside each other, in containers along x and z. */
const BESIDE: readonly (readonly [number, number])[] = [[0, 0], [3.6, 0], [0, 3.6]];
export const layerAt = (layer: number): Point => fromGrid(BESIDE[layer]![0] * CELL, 0, BESIDE[layer]![1] * CELL);

/** A stack on the ground, with its layers on top of or beside each other. */
export function standing(stack: Stack, { name = '', every = 0, wait = 0, apart = false }: Options & { apart?: boolean } = {}): Placed[] {
  const height = stack.heights.map(() => 0);
  return orderOf(stack).map((square, i) => {
    const level = height[square]!;
    height[square]! += 1;
    const [dx, dz] = apart ? BESIDE[level]! : [0, 0];
    const [x, z] = [(square % stack.wide) - (stack.wide - 1) / 2 + dx, Math.floor(square / stack.wide) - (stack.deep - 1) / 2 + dz];
    return { key: `${name}${square}:${level}`, at: fromGrid(x * CELL, apart ? 0 : level * CELL, z * CELL), delay: wait + i * every, aboard: false };
  });
}

/** Three across on the deck, and on from there along the ship. */
export const onDeck = (place: number): readonly [x: number, z: number] => [5 - Math.floor(place / 3) * CELL, ((place % 3) - 1) * CELL];

/** The first so many of a stack go aboard, from the top, and the others stay. */
export function loading(stack: Stack, count: number, [x0, y0, z0]: Point, seconds: number, options: Parameters<typeof standing>[1] = {}): Placed[] {
  const all = standing(stack, options).reverse().map((one) => ({ ...one, delay: 0 }));
  return all.map((one, i) => {
    if (i >= count) return one;
    const [x, z] = onDeck(i);
    return { ...one, at: [x0 + x, y0, z0 + z], delay: (i / all.length) * seconds, aboard: true };
  });
}
