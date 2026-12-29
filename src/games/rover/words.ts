import { drive } from './rules';
import type { Drive, Effect, Yard } from './rules';

/** What is painted on a tile. */
export const effectText = (effect: Effect): string => ('by' in effect ? `${effect.by > 0 ? '+' : '−'}${Math.abs(effect.by)}` : 'times' in effect ? '×2' : ':2');

/** The sum along the path, as it is planned: `12 − 3 + 5`. */
export function sumOf(yard: Yard, path: readonly number[]): string {
  return [String(yard.charge), ...path.slice(1).flatMap((tile) => {
    const effect = yard.tiles[tile];
    return effect && effect !== 'wall' ? [effectText(effect).replace(/^(.)/, '$1 ')] : [];
  })].join(' ');
}

interface TileNames {
  station: string;
  start: string;
  blocked: string;
  effect: (effect: Effect) => string;
}

const nameWith = ({ station, start, blocked, effect }: TileNames) => (yard: Yard, tile: number): string => {
  const on = yard.tiles[tile];
  return tile === yard.station ? station : tile === yard.start ? start : on && on !== 'wall' ? effect(on) : blocked;
};

const show = (n: number): string => String(n).replace('.', ',');

const nb = {
  /** A charge, which can be a half. */
  show,
  tileName: nameWith({
    station: 'stasjonen',
    start: 'start',
    blocked: 'stengt',
    effect: (effect) => ('by' in effect ? `${effect.by > 0 ? 'pluss' : 'minus'} ${Math.abs(effect.by)}` : 'times' in effect ? 'ganger 2' : 'delt på 2'),
  }),
  task: ({ charge, goal }: Yard): string => `Batteriet er på ${charge}. Kom fram til stasjonen med akkurat ${goal}.`,
  result: ({ off, arrived, charges }: Drive): string => {
    if (!arrived) return 'Batteriet ble tomt på veien.';
    const end = show(charges.at(-1)!);
    return off === 0 ? `Akkurat ${end}!` : `Batteriet er på ${end}. Det er ${show(Math.abs(off))} for ${off < 0 ? 'lite' : 'mye'}.`;
  },
  scene: (task: string): string => `En rover på kaia. ${task}`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, tur ${at} av ${of}`,
  trip: 'Turen',
  plan: 'Planlegg turen',
  up: 'Opp',
  left: 'Venstre',
  down: 'Ned',
  right: 'Høyre',
  help: 'Hjelp',
  go: 'Kjør',
  next: 'Neste',
};

const en: typeof nb = {
  show: String,
  tileName: nameWith({
    station: 'the station',
    start: 'start',
    blocked: 'blocked',
    effect: (effect) => ('by' in effect ? `${effect.by > 0 ? 'plus' : 'minus'} ${Math.abs(effect.by)}` : 'times' in effect ? 'times 2' : 'divided by 2'),
  }),
  task: ({ charge, goal }) => `The battery is at ${charge}. Reach the station with exactly ${goal}.`,
  result: ({ off, arrived, charges }) => {
    if (!arrived) return 'The battery ran out on the way.';
    const end = charges.at(-1)!;
    return off === 0 ? `Exactly ${end}!` : `The battery is at ${end}. That is ${Math.abs(off)} too ${off < 0 ? 'little' : 'much'}.`;
  },
  scene: (task) => `A rover on the quay. ${task}`,
  level: (level, at, of) => `Level ${level}, trip ${at} of ${of}`,
  trip: 'The trip',
  plan: 'Plan the trip',
  up: 'Up',
  left: 'Left',
  down: 'Down',
  right: 'Right',
  help: 'Help',
  go: 'Drive',
  next: 'Next',
};

export const WORDS = { nb, en };

/** The battery on the way, as help: `12 → 9 → 14`. */
export const countAlong = (yard: Yard, path: readonly number[], number: (n: number) => string): string => {
  const { charges } = drive(yard, path);
  return charges.slice(0, path.at(-1) === yard.station ? -1 : undefined).map(number).join(' → ');
};
