import type { Link, Way } from './rules';

export type Player = 0 | 1;

const NAMES = { nb: ['Gul', 'Blå'], en: ['Yellow', 'Blue'] } as const;

const nb = {
  /** What the player on turn is asked. */
  ask: (who: Player, two: boolean, way: Way | null): string => `${two ? `${NAMES.nb[who]}: ` : ''}${way ? 'Trykk på ruta du kommer til.' : 'Velg pluss eller minus.'}`,
  /** A move that was made: `Blå: 34 + 10 + 4 = 48. Opp stigen til 78!` */
  told: (who: Player, way: Way, link: Link | undefined): string => {
    const end = way.stops.at(-1)!;
    const moved = `${NAMES.nb[who]}: ${way.text} = ${end}.`;
    return link ? `${moved} ${link.to > end ? 'Opp stigen' : 'Ned slangen'} til ${link.to}!` : moved;
  },
  /** The square that was pressed is not where the dice lead. */
  missed: (square: number, way: Way): string => {
    const off = square - way.stops.at(-1)!;
    return `${square} er ${Math.abs(off)} for ${off < 0 ? 'lite' : 'mye'}. Følg sporet.`;
  },
  /** On a small board the first press only marks. */
  marks: (square: number): string => `Rute ${square}? Trykk en gang til.`,
  won: (who: Player, two: boolean): string => (two ? `${NAMES.nb[who]} er framme først!` : who === 0 ? 'Du er framme først!' : 'Blå kom først. Prøv en ny runde.'),
  /** The same line for the voice. */
  spoken: (line: string): string => line.replaceAll(' + ', ' pluss ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' ganger ').replaceAll(' = ', ' er '),
  first: (size: number): string => `Først til ${size} vinner.`,
  computer: (dice: readonly number[]): string => `Blå kaster ${dice.join(' og ')}.`,
  outside: 'Da havner du utenfor brettet. Velg noe annet.',
  scene: (size: number, [yellow, blue]: readonly [number, number]): string => `Et brett med ${size} ruter på siden av et skip. Gul står på ${yellow}, blå på ${blue}.`,
  level: (level: number, turn: Player | null): string => `Nivå ${level}${turn === null ? '' : `, ${NAMES.nb[turn].toLowerCase()} sin tur`}`,
  against: 'Mot maskinen',
  players: 'To spillere',
  die: (eyes: number): string => `Terning ${eyes}`,
  sign: { '+': 'Pluss', '−': 'Minus', '×': 'Ganger' },
  sum: 'Regnestykke',
  help: 'Hjelp',
  next: 'Neste',
};

const en: typeof nb = {
  ask: (who, two, way) => `${two ? `${NAMES.en[who]}: ` : ''}${way ? 'Press the square you land on.' : 'Choose plus or minus.'}`,
  told: (who, way, link) => {
    const end = way.stops.at(-1)!;
    const moved = `${NAMES.en[who]}: ${way.text} = ${end}.`;
    return link ? `${moved} ${link.to > end ? 'Up the ladder' : 'Down the snake'} to ${link.to}!` : moved;
  },
  missed: (square, way) => {
    const off = square - way.stops.at(-1)!;
    return `${square} is ${Math.abs(off)} too ${off < 0 ? 'little' : 'much'}. Follow the trail.`;
  },
  marks: (square) => `Square ${square}? Press once more.`,
  won: (who, two) => (two ? `${NAMES.en[who]} is there first!` : who === 0 ? 'You are there first!' : 'Blue got there first. Try another round.'),
  spoken: (line) => line.replaceAll(' + ', ' plus ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' times ').replaceAll(' = ', ' is '),
  first: (size) => `First to ${size} wins.`,
  computer: (dice) => `Blue rolls ${dice.join(' and ')}.`,
  outside: 'That takes you off the board. Choose something else.',
  scene: (size, [yellow, blue]) => `A board with ${size} squares on the side of a ship. Yellow is on ${yellow}, blue on ${blue}.`,
  level: (level, turn) => `Level ${level}${turn === null ? '' : `, ${NAMES.en[turn].toLowerCase()}’s turn`}`,
  against: 'One player',
  players: 'Two players',
  die: (eyes) => `Die ${eyes}`,
  sign: { '+': 'Plus', '−': 'Minus', '×': 'Times' },
  sum: 'Sum',
  help: 'Help',
  next: 'Next',
};

export const WORDS = { nb, en };
