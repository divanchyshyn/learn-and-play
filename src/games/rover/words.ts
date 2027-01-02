import type { Effect, Link, Yard } from './rules';

/** What is painted on a tile. */
export const effectText = (effect: Effect): string => ('by' in effect ? `${effect.by > 0 ? '+' : '−'}${Math.abs(effect.by)}` : 'times' in effect ? '×2' : ':2');

/** The same in a sum, with room after the sign: `− 3`. */
export const termText = (effect: Effect): string => effectText(effect).replace(/^(.)/, '$1 ');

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

/** One tile as it is said: "pluss 3". */
const saidNb = (effect: Effect): string => ('by' in effect ? `${effect.by > 0 ? 'pluss' : 'minus'} ${Math.abs(effect.by)}` : 'times' in effect ? 'ganger 2' : 'delt på 2');
const saidEn = (effect: Effect): string => ('by' in effect ? `${effect.by > 0 ? 'plus' : 'minus'} ${Math.abs(effect.by)}` : 'times' in effect ? 'times 2' : 'divided by 2');

const show = (n: number): string => String(n).replace('.', ',');
/** One sentence for each step, and never two steps in one: "12 pluss 3 er 15." */
const worked = (links: readonly Link[], said: (effect: Effect) => string, is: string): string[] =>
  links.map(({ before, effect, after }) => `${show(before)} ${said(effect)} ${is} ${show(after)}.`);

const nb = {
  /** A charge, which can be a half. */
  show,
  tileName: nameWith({ station: 'stasjonen', start: 'start', blocked: 'stengt', effect: saidNb }),
  task: ({ charge, goal }: Yard): string => `Batteriet er på ${charge}. Kom fram til stasjonen med akkurat ${goal}.`,
  solved: (goal: number): string => `Akkurat ${goal}!`,
  /** The help: the first part of the chosen way is worked out, and the rest is only read. */
  help: (charge: number, known: readonly Link[], [next, ...later]: readonly Link[]): string => [
    `Du begynner med ${charge}.`,
    ...worked(known, saidNb, 'er'),
    `Hva er ${show(next!.before)} ${saidNb(next!.effect)}?`,
    ...later.map(({ effect }) => `Deretter ${saidNb(effect)}.`),
  ].join(' '),
  shown: (charge: number, all: readonly Link[]): string => [`Du begynner med ${charge}.`, ...worked(all, saidNb, 'er')].join(' '),
  scene: (task: string): string => `En rover på kaia. ${task}`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, tur ${at} av ${of}`,
  trip: 'Turen',
  plan: 'Planlegg turen',
  up: 'Opp',
  left: 'Venstre',
  down: 'Ned',
  right: 'Høyre',
  go: 'Kjør',
};

const en: typeof nb = {
  show: String,
  tileName: nameWith({ station: 'the station', start: 'start', blocked: 'blocked', effect: saidEn }),
  task: ({ charge, goal }) => `The battery is at ${charge}. Reach the station with exactly ${goal}.`,
  solved: (goal) => `Exactly ${goal}!`,
  help: (charge, known, [next, ...later]) => [
    `You start with ${charge}.`,
    ...worked(known, saidEn, 'is'),
    `What is ${next!.before} ${saidEn(next!.effect)}?`,
    ...later.map(({ effect }) => `After that ${saidEn(effect)}.`),
  ].join(' '),
  shown: (charge, all) => [`You start with ${charge}.`, ...worked(all, saidEn, 'is')].join(' '),
  scene: (task) => `A rover on the quay. ${task}`,
  level: (level, at, of) => `Level ${level}, trip ${at} of ${of}`,
  trip: 'The trip',
  plan: 'Plan the trip',
  up: 'Up',
  left: 'Left',
  down: 'Down',
  right: 'Right',
  go: 'Drive',
};

export const WORDS = { nb, en };
