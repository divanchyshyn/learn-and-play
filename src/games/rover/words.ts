import { drive } from './rules';
import type { Drive, Effect, Yard } from './rules';

export const show = (n: number): string => String(n).replace('.', ',');

/** What is painted on a tile. */
export const effectText = (effect: Effect): string => ('by' in effect ? `${effect.by > 0 ? '+' : '−'}${Math.abs(effect.by)}` : 'times' in effect ? '×2' : ':2');

const effectSpoken = (effect: Effect): string => ('by' in effect ? `${effect.by > 0 ? 'pluss' : 'minus'} ${Math.abs(effect.by)}` : 'times' in effect ? 'ganger 2' : 'delt på 2');

export const tileName = (yard: Yard, tile: number): string => {
  const effect = yard.tiles[tile];
  return tile === yard.station ? 'stasjonen' : tile === yard.start ? 'start' : effect && effect !== 'wall' ? effectSpoken(effect) : 'stengt';
};

export const task = ({ charge, goal }: Yard): string => `Batteriet er på ${charge}. Kom fram til stasjonen med akkurat ${goal}.`;

/** The sum along the path, as it is planned: `12 − 3 + 5`. */
export function sumOf(yard: Yard, path: readonly number[]): string {
  return [String(yard.charge), ...path.slice(1).flatMap((tile) => {
    const effect = yard.tiles[tile];
    return effect && effect !== 'wall' ? [effectText(effect).replace(/^(.)/, '$1 ')] : [];
  })].join(' ');
}

/** The battery on the way, as help: `12, 9, 14`. */
export const countAlong = (yard: Yard, path: readonly number[]): string => {
  const { charges } = drive(yard, path);
  return charges.slice(0, path.at(-1) === yard.station ? -1 : undefined).map(show).join(' → ');
};

export function result({ off, arrived, charges }: Drive): string {
  if (!arrived) return 'Batteriet ble tomt på veien.';
  const end = show(charges.at(-1)!);
  return off === 0 ? `Akkurat ${end}!` : `Batteriet er på ${end}. Det er ${show(Math.abs(off))} for ${off < 0 ? 'lite' : 'mye'}.`;
}
