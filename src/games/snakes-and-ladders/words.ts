import type { Leg, Link, Load, Sign, Way } from './rules';

export type Player = 0 | 1;

const NAMES = { nb: ['Gul', 'Blå'], en: ['Yellow', 'Blue'] } as const;

/** What a crate says: `12`, or `3 × 8`. */
export const loadText = ({ squares, times }: Load): string => (times ? times.join(' × ') : String(squares));
/** A move as it is written, without the answer: `27 + 12`. */
export const wayText = ({ from, sign, load }: Way): string => `${from} ${sign} ${loadText(load)}`;
export const legText = ({ from, sign, by, to }: Leg, open = false): string => `${from} ${sign} ${by} = ${open ? '?' : to}`;

const nb = {
  /** What the player on turn does next. `who` is null when only one plays. */
  ask: (who: Player | null, sign: boolean, flag: boolean): string => `${who === null ? '' : `${NAMES.nb[who]}: `}${!sign ? 'Velg pluss eller minus.' : !flag ? 'Sett flagget der du havner.' : 'Trykk Kjør.'}`,
  /** A move that was made: `Blå: 34 + 14 = 48. Opp stigen til 78!` */
  told: (who: Player | null, way: Way, link: Link | undefined): string => {
    const moved = `${who === null ? '' : `${NAMES.nb[who]}: `}${wayText(way)} = ${way.end}.`;
    return link ? `${moved} ${nb.slides(link)}` : moved;
  },
  slides: ({ from, to }: Link): string => `${to > from ? 'Opp stigen' : 'Ned slangen'} til ${to}!`,
  won: (who: Player, two: boolean): string => (two ? `${NAMES.nb[who]} er framme først!` : who === 0 ? 'Du er framme først!' : 'Blå kom først. Prøv en ny runde.'),
  /** The same line for the voice. */
  spoken: (line: string): string => line.replace(/= \?/g, '= hva?').replaceAll(' + ', ' pluss ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' ganger ').replaceAll(' = ', ' er '),
  /** What is left after the help. */
  rest: 'Så kommer resten.',
  takeRest: 'Så tar du bort resten.',
  locked: 'Stigen er låst denne gangen.',
  first: (size: number): string => `Først til ${size} vinner.`,
  computer: (load: Load): string => `Blå får ${loadText(load)}.`,
  scene: (size: number, [yellow, blue]: readonly [number, number]): string => `Et brett med ${size} ruter på siden av et skip. Gul står på ${yellow}, blå på ${blue}.`,
  level: (level: number, turn: Player | null): string => `Nivå ${level}${turn === null ? '' : `, ${NAMES.nb[turn].toLowerCase()} sin tur`}`,
  against: 'Mot maskinen',
  players: 'To spillere',
  crate: (load: Load): string => `Kassa sier ${loadText(load)}`.replace('×', 'ganger'),
  stands: (square: number): string => `Du står på ${square}`,
  sign: { '+': 'Pluss', '−': 'Minus' } as Record<Sign, string>,
  flagOn: (square: number): string => `Flagget står på ${square}.`,
  flag: 'Flytt flagget',
  steps: { '-1': 'Én tilbake', 1: 'Én fram', 10: 'Ti opp', '-10': 'Ti ned' },
  drive: 'Kjør',
  next: 'Videre',
};

const en: typeof nb = {
  ask: (who, sign, flag) => `${who === null ? '' : `${NAMES.en[who]}: `}${!sign ? 'Choose plus or minus.' : !flag ? 'Put the flag where you land.' : 'Press Drive.'}`,
  told: (who, way, link) => {
    const moved = `${who === null ? '' : `${NAMES.en[who]}: `}${wayText(way)} = ${way.end}.`;
    return link ? `${moved} ${en.slides(link)}` : moved;
  },
  slides: ({ from, to }) => `${to > from ? 'Up the ladder' : 'Down the snake'} to ${to}!`,
  won: (who, two) => (two ? `${NAMES.en[who]} is there first!` : who === 0 ? 'You are there first!' : 'Blue got there first. Try another round.'),
  spoken: (line) => line.replace(/= \?/g, '= what?').replaceAll(' + ', ' plus ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' times ').replaceAll(' = ', ' is '),
  rest: 'Then comes the rest.',
  takeRest: 'Then take away the rest.',
  locked: 'The ladder is locked this time.',
  first: (size) => `First to ${size} wins.`,
  computer: (load) => `Blue gets ${loadText(load)}.`,
  scene: (size, [yellow, blue]) => `A board with ${size} squares on the side of a ship. Yellow is on ${yellow}, blue on ${blue}.`,
  level: (level, turn) => `Level ${level}${turn === null ? '' : `, ${NAMES.en[turn].toLowerCase()}’s turn`}`,
  against: 'One player',
  players: 'Two players',
  crate: (load) => `The crate says ${loadText(load)}`.replace('×', 'times'),
  stands: (square) => `You are on ${square}`,
  sign: { '+': 'Plus', '−': 'Minus' },
  flagOn: (square) => `The flag is on ${square}.`,
  flag: 'Move the flag',
  steps: { '-1': 'One back', 1: 'One forward', 10: 'Ten up', '-10': 'Ten down' },
  drive: 'Drive',
  next: 'Go on',
};

export const WORDS = { nb, en };
