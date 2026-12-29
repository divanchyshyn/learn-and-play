import { listed } from '../../language';
import { calculate } from '../../maths';
import { readAs } from './rules';
import type { Clue, Vault } from './rules';

export const LETTERS = ['A', 'B', 'C'] as const;
const name = (dial: number): string => LETTERS[dial]!;
const SIGN = { plus: '+', minus: '−' } as const;

/** A clue as it is written. Letters stand for the dials, and only odd and even need words. */
function clueWith(clue: Clue, even: string, odd: string): string {
  switch (clue.kind) {
    case 'sum': return `${clue.of.map(name).join(' + ')} = ${clue.is}`;
    case 'difference': return `${name(clue.from)} − ${name(clue.take)} = ${clue.is}`;
    case 'product': return `${clue.of.map(name).join(' × ')} = ${clue.is}`;
    case 'double': return `${name(clue.small)} + ${name(clue.small)} = ${name(clue.large)}`;
    case 'even': return `${name(clue.dial)} ${even}`;
    case 'odd': return `${name(clue.dial)} ${odd}`;
    case 'larger': return `${name(clue.dial)} > ${name(clue.than)}`;
    case 'number': return `${clue.of.map(name).join('')} = ${clue.a} ${SIGN[clue.sign]} ${clue.b}`;
  }
}

/** How far off the number on all the dials is, when it is the only clue. The lamp alone would say too little. */
function numberOff({ clues }: Vault, tried: readonly number[]): number | null {
  const [only] = clues;
  return clues.length === 1 && only?.kind === 'number' ? readAs(only.of, tried) - calculate(only.sign, only.a, only.b) : null;
}

const nb = {
  task: 'Finn koden. Alle lampene skal lyse.',
  /** A clue as it is written. */
  clue: (clue: Clue): string => clueWith(clue, 'er partall', 'er oddetall'),
  /** The same clue for the voice. */
  clueSpoken: (clue: Clue): string => {
    if (clue.kind === 'larger') return `${name(clue.dial)} er større enn ${name(clue.than)}.`;
    const line = clue.kind === 'number' ? `${listed('nb', clue.of.map(name))} er sifrene i svaret på ${clue.a} ${SIGN[clue.sign]} ${clue.b}` : nb.clue(clue);
    return `${line.replaceAll('+', 'pluss').replaceAll('−', 'minus').replaceAll('×', 'ganger').replace('=', 'er')}.`;
  },
  result: (met: readonly boolean[], vault: Vault, tried: readonly number[]): string => {
    const lit = met.filter(Boolean).length;
    if (lit === met.length) return `Døra er åpen! Koden er ${vault.code.join('')}.`;
    const off = numberOff(vault, tried);
    if (off !== null) return `Hjulene viser ${tried.join('')}. Det er ${Math.abs(off)} for ${off < 0 ? 'lite' : 'mye'}.`;
    return lit === 0 ? 'Ingen lamper lyser ennå.' : `${lit} av ${met.length} lamper lyser.`;
  },
  scene: (code: readonly number[]): string => `En ståldør med kodelås. Hjulene viser ${code.join(', ')}.`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, dør ${at} av ${of}`,
  clues: 'Ledetråder',
  lit: 'Lyser',
  dark: 'Lyser ikke',
  untried: 'Ikke prøvd',
  dial: (letter: string): string => `Hjul ${letter}`,
  up: 'Opp',
  down: 'Ned',
  help: 'Hjelp',
  open: 'Åpne',
  next: 'Neste',
};

const en: typeof nb = {
  task: 'Find the code. All the lamps must light up.',
  clue: (clue) => clueWith(clue, 'is even', 'is odd'),
  clueSpoken: (clue) => {
    if (clue.kind === 'larger') return `${name(clue.dial)} is larger than ${name(clue.than)}.`;
    const line = clue.kind === 'number' ? `${listed('en', clue.of.map(name))} are the digits in the answer to ${clue.a} ${SIGN[clue.sign]} ${clue.b}` : en.clue(clue);
    return `${line.replaceAll('+', 'plus').replaceAll('−', 'minus').replaceAll('×', 'times').replace('=', 'is')}.`;
  },
  result: (met, vault, tried) => {
    const lit = met.filter(Boolean).length;
    if (lit === met.length) return `The door is open! The code is ${vault.code.join('')}.`;
    const off = numberOff(vault, tried);
    if (off !== null) return `The dials show ${tried.join('')}. That is ${Math.abs(off)} too ${off < 0 ? 'little' : 'much'}.`;
    return lit === 0 ? 'No lamps are lit yet.' : `${lit} of ${met.length} lamps ${lit === 1 ? 'is' : 'are'} lit.`;
  },
  scene: (code) => `A steel door with a code lock. The dials show ${code.join(', ')}.`,
  level: (level, at, of) => `Level ${level}, door ${at} of ${of}`,
  clues: 'Clues',
  lit: 'Lit',
  dark: 'Not lit',
  untried: 'Not tried',
  dial: (letter) => `Dial ${letter}`,
  up: 'Up',
  down: 'Down',
  help: 'Help',
  open: 'Open',
  next: 'Next',
};

export const WORDS = { nb, en };
