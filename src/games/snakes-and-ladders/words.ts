import type { Leg, Link, Load, Use, Way } from './rules';

export type Player = 0 | 1;

const NAMES = { nb: ['Gul', 'Blå'], en: ['Yellow', 'Blue'] } as const;

export const legText = ({ from, sign, by, to }: Leg, open = false): string => `${from} ${sign} ${by} = ${open ? '?' : to}`;

const nb = {
  /** What the player on turn does next. `who` is null when only one plays. */
  ask: (who: Player | null, signs: boolean, times: boolean, flag: boolean): string => `${who === null ? '' : `${NAMES.nb[who]}: `}${!signs ? (times ? 'Velg pluss, minus eller ganger.' : 'Velg pluss eller minus for hver kasse.') : !flag ? 'Sett flagget der du havner.' : 'Trykk Kjør.'}`,
  /** A move that was made: `Blå: 34 + 20 − 6 = 48. Opp stigen til 78!` */
  told: (who: Player | null, way: Way, link: Link | undefined): string => {
    const moved = `${who === null ? '' : `${NAMES.nb[who]}: `}${way.text} = ${way.end}.`;
    return link ? `${moved} ${nb.slides(link)}` : moved;
  },
  slides: ({ from, to }: Link): string => `${to > from ? 'Opp stigen' : 'Ned slangen'} til ${to}!`,
  won: (who: Player, two: boolean): string => (two ? `${NAMES.nb[who]} er framme først!` : who === 0 ? 'Du er framme først!' : 'Blå kom først. Prøv en ny runde.'),
  /** The same line for the voice. */
  spoken: (line: string): string => line.replace(/= \?/g, '= hva?').replaceAll(' + ', ' pluss ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' ganger ').replaceAll(' = ', ' er '),
  locked: 'Stigen er låst denne gangen.',
  first: (size: number): string => `Først til ${size} vinner.`,
  computer: ([a, b]: Load): string => `Blå får ${a} og ${b}.`,
  scene: (size: number, [yellow, blue]: readonly [number, number]): string => `Et brett med ${size} ruter på siden av et skip. Gul står på ${yellow}, blå på ${blue}.`,
  level: (level: number, turn: Player | null): string => `Nivå ${level}${turn === null ? '' : `, ${NAMES.nb[turn].toLowerCase()} sin tur`}`,
  against: 'Mot maskinen',
  players: 'To spillere',
  crate: (n: number): string => `Kassa sier ${n}`,
  stands: (square: number): string => `Du står på ${square}`,
  sign: { '+': 'Pluss', '−': 'Minus', '×': 'Ganger' } as Record<Use['second'], string>,
  flagOn: (square: number): string => `Flagget står på ${square}.`,
  flag: 'Flytt flagget',
  steps: { '-1': 'Én tilbake', 1: 'Én fram', 10: 'Ti opp', '-10': 'Ti ned' },
  drive: 'Kjør',
  next: 'Videre',
};

const en: typeof nb = {
  ask: (who, signs, times, flag) => `${who === null ? '' : `${NAMES.en[who]}: `}${!signs ? (times ? 'Choose plus, minus or times.' : 'Choose plus or minus for each crate.') : !flag ? 'Put the flag where you land.' : 'Press Drive.'}`,
  told: (who, way, link) => {
    const moved = `${who === null ? '' : `${NAMES.en[who]}: `}${way.text} = ${way.end}.`;
    return link ? `${moved} ${en.slides(link)}` : moved;
  },
  slides: ({ from, to }) => `${to > from ? 'Up the ladder' : 'Down the snake'} to ${to}!`,
  won: (who, two) => (two ? `${NAMES.en[who]} is there first!` : who === 0 ? 'You are there first!' : 'Blue got there first. Try another round.'),
  spoken: (line) => line.replace(/= \?/g, '= what?').replaceAll(' + ', ' plus ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' times ').replaceAll(' = ', ' is '),
  locked: 'The ladder is locked this time.',
  first: (size) => `First to ${size} wins.`,
  computer: ([a, b]) => `Blue gets ${a} and ${b}.`,
  scene: (size, [yellow, blue]) => `A board with ${size} squares on the side of a ship. Yellow is on ${yellow}, blue on ${blue}.`,
  level: (level, turn) => `Level ${level}${turn === null ? '' : `, ${NAMES.en[turn].toLowerCase()}’s turn`}`,
  against: 'One player',
  players: 'Two players',
  crate: (n) => `The crate says ${n}`,
  stands: (square) => `You are on ${square}`,
  sign: { '+': 'Plus', '−': 'Minus', '×': 'Times' },
  flagOn: (square) => `The flag is on ${square}.`,
  flag: 'Move the flag',
  steps: { '-1': 'One back', 1: 'One forward', 10: 'Ten up', '-10': 'Ten down' },
  drive: 'Drive',
  next: 'Go on',
};

export const WORDS = { nb, en };
