import { listed } from '../../language';
import type { Clue, Sum } from './rules';

export const LETTERS = ['A', 'B', 'C'] as const;
const name = (dial: number): string => LETTERS[dial]!;
const SIGN = { plus: '+', minus: '−' } as const;

const sumWith = ({ a, b, sign }: Sum, double: string): string => (sign === 'double' ? `${double} ${a}` : `${a} ${SIGN[sign]} ${b}`);

const spokenSigns = (line: string, plus: string, minus: string, times: string, is: string): string =>
  line.replaceAll('+', plus).replaceAll('−', minus).replaceAll('×', times).replaceAll('=', is);

const nb = {
  task: 'Finn koden.',
  /** A clue as it is written, short. */
  clue: (clue: Clue): string => {
    switch (clue.kind) {
      case 'sum': return `${clue.of.map(name).join(' + ')} = ${clue.is}`;
      case 'difference': return `${name(clue.from)} − ${name(clue.take)} = ${clue.is}`;
      case 'product': return `${clue.of.map(name).join(' × ')} = ${clue.is}`;
      case 'double': return `${name(clue.small)} + ${name(clue.small)} = ${name(clue.large)}`;
      case 'even': return `${name(clue.dial)} er partall`;
      case 'odd': return `${name(clue.dial)} er oddetall`;
      case 'larger': return `${name(clue.dial)} er større enn ${name(clue.than)}`;
      case 'parity': return clue.even ? 'Partall' : 'Oddetall';
      case 'between': return `Mellom ${clue.low} og ${clue.high}`;
      case 'closer': return `Nærmere ${clue.to} enn ${clue.than}`;
      case 'places': {
        const [big, small] = clue.more === 'tens' ? ['Tierne', 'enerne'] : ['Enerne', 'tierne'];
        return `${big} er ${clue.by === 1 ? 'én' : clue.by} mer enn ${small}`;
      }
      case 'above': return `Større enn ${sumWith(clue, 'det dobbelte av')}`;
      case 'below': return `Mindre enn ${sumWith(clue, 'det dobbelte av')}`;
      case 'answer': return `${clue.of.map(name).join('')} = ${sumWith(clue, 'det dobbelte av')}`;
    }
  },
  /** The same clue for the voice, as a sentence. */
  clueSpoken: (clue: Clue): string => {
    const written = nb.clue(clue);
    const line = clue.kind === 'parity' ? `Tallet er ${written.toLowerCase()}`
      : clue.kind === 'between' || clue.kind === 'closer' || clue.kind === 'above' || clue.kind === 'below' ? `Tallet er ${written.charAt(0).toLowerCase()}${written.slice(1)}`
      : clue.kind === 'answer' ? `${listed('nb', clue.of.map(name))} er sifrene i svaret på ${sumWith(clue, 'det dobbelte av')}`
      : written;
    return `${spokenSigns(line, 'pluss', 'minus', 'ganger', 'er')}.`;
  },
  solved: (code: string): string => `Døra er åpen! Koden er ${code}.`,
  lamps: (lit: number, all: number): string => (lit === 0 ? 'Ingen lamper lyser.' : `${lit} av ${all} lamper lyser.`),
  boardSays: (clue: string): string => `Tavla viser tallene som passer med: ${clue}`,
  walkSays: (code: string): string => `Vi går gjennom ledetrådene, én etter én, og stryker det som ikke passer. Til slutt står ${code} igjen.`,
  boardNumber: 'Tallet',
  dialSays: (letter: string): string => `Hjul ${letter}`,
  scene: (code: readonly number[]): string => `En ståldør med kodelås. Hjulene viser ${code.join(', ')}.`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, dør ${at} av ${of}`,
  clues: 'Ledetråder',
  lit: 'Lyser',
  dark: 'Lyser ikke',
  untried: 'Ikke prøvd',
  dial: (letter: string): string => `Hjul ${letter}`,
  up: 'Opp',
  down: 'Ned',
  open: 'Åpne',
};

const en: typeof nb = {
  task: 'Find the code.',
  clue: (clue) => {
    switch (clue.kind) {
      case 'even': return `${name(clue.dial)} is even`;
      case 'odd': return `${name(clue.dial)} is odd`;
      case 'larger': return `${name(clue.dial)} is larger than ${name(clue.than)}`;
      case 'parity': return clue.even ? 'Even number' : 'Odd number';
      case 'between': return `Between ${clue.low} and ${clue.high}`;
      case 'closer': return `Closer to ${clue.to} than to ${clue.than}`;
      case 'places': {
        const [big, small] = clue.more === 'tens' ? ['Tens are', 'ones'] : ['Ones are', 'tens'];
        return `${big} ${clue.by} more than ${small}`;
      }
      case 'above': return `Larger than ${sumWith(clue, 'double')}`;
      case 'below': return `Smaller than ${sumWith(clue, 'double')}`;
      case 'answer': return `${clue.of.map(name).join('')} = ${sumWith(clue, 'double')}`;
      default: return nb.clue(clue);
    }
  },
  clueSpoken: (clue) => {
    const written = en.clue(clue);
    const line = clue.kind === 'parity' ? `The number is ${clue.even ? 'even' : 'odd'}`
      : clue.kind === 'between' || clue.kind === 'closer' || clue.kind === 'above' || clue.kind === 'below' ? `The number is ${written.charAt(0).toLowerCase()}${written.slice(1)}`
      : clue.kind === 'answer' ? `${listed('en', clue.of.map(name))} are the digits in the answer to ${sumWith(clue, 'double')}`
      : written;
    return `${spokenSigns(line, 'plus', 'minus', 'times', 'is')}.`;
  },
  solved: (code) => `The door is open! The code is ${code}.`,
  lamps: (lit, all) => (lit === 0 ? 'No lamps are lit.' : `${lit} of ${all} lamps ${lit === 1 ? 'is' : 'are'} lit.`),
  boardSays: (clue) => `The board shows the numbers that fit: ${clue}`,
  walkSays: (code) => `We go through the clues, one by one, and cross out what does not fit. In the end ${code} is left.`,
  boardNumber: 'The number',
  dialSays: (letter) => `Dial ${letter}`,
  scene: (code) => `A steel door with a code lock. The dials show ${code.join(', ')}.`,
  level: (level, at, of) => `Level ${level}, door ${at} of ${of}`,
  clues: 'Clues',
  lit: 'Lit',
  dark: 'Not lit',
  untried: 'Not tried',
  dial: (letter) => `Dial ${letter}`,
  up: 'Up',
  down: 'Down',
  open: 'Open',
};

export const WORDS = { nb, en };
