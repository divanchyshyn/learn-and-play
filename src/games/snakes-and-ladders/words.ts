import type { Link, Way } from './rules';

export const NAMES = ['Gul', 'Blå'] as const;
export type Player = 0 | 1;

/** What the player on turn is asked. */
export const ask = (who: Player, two: boolean, use: Way | null): string =>
  `${two ? `${NAMES[who]}: ` : ''}${use ? 'Trykk på ruta du kommer til.' : 'Velg pluss eller minus.'}`;

/** A move that was made: `Blå: 34 + 10 + 4 = 48. Opp til 78!` */
export function told(who: Player, way: Way, link: Link | undefined): string {
  const end = way.stops.at(-1)!;
  const moved = `${NAMES[who]}: ${way.text} = ${end}.`;
  if (!link) return moved;
  return `${moved} ${link.to > end ? 'Opp stigen' : 'Ned slangen'} til ${link.to}!`;
}

/** The square that was pressed is not where the dice lead. */
export function missed(square: number, way: Way): string {
  const off = square - way.stops.at(-1)!;
  return `${square} er ${Math.abs(off)} for ${off < 0 ? 'lite' : 'mye'}. Følg sporet.`;
}

/** On a small board the first press only marks. */
export const marks = (square: number): string => `Rute ${square}? Trykk en gang til.`;

export const won = (who: Player, two: boolean): string => (two ? `${NAMES[who]} er framme først!` : who === 0 ? 'Du er framme først!' : 'Blå kom først. Prøv en ny runde.');

/** The same line for the voice. */
export const spoken = (line: string): string =>
  line.replaceAll(' + ', ' pluss ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' ganger ').replaceAll(' = ', ' er ');
