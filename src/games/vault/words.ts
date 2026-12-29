import { calculate } from '../../maths';
import { readAs } from './rules';
import type { Clue, Vault } from './rules';

export const LETTERS = ['A', 'B', 'C'] as const;
const name = (dial: number): string => LETTERS[dial]!;
const SIGN = { plus: '+', minus: '−' } as const;

/** A clue as it is written. Letters stand for the dials. */
export function clueText(clue: Clue): string {
  switch (clue.kind) {
    case 'sum': return `${clue.of.map(name).join(' + ')} = ${clue.is}`;
    case 'difference': return `${name(clue.from)} − ${name(clue.take)} = ${clue.is}`;
    case 'product': return `${clue.of.map(name).join(' × ')} = ${clue.is}`;
    case 'double': return `${name(clue.small)} + ${name(clue.small)} = ${name(clue.large)}`;
    case 'even': return `${name(clue.dial)} er partall`;
    case 'odd': return `${name(clue.dial)} er oddetall`;
    case 'larger': return `${name(clue.dial)} > ${name(clue.than)}`;
    case 'number': return `${clue.of.map(name).join('')} = ${clue.a} ${SIGN[clue.sign]} ${clue.b}`;
  }
}

/** The same clue for the voice. */
export function clueSpoken(clue: Clue): string {
  if (clue.kind === 'larger') return `${name(clue.dial)} er større enn ${name(clue.than)}.`;
  const line = clue.kind === 'number'
    ? clueText(clue).replace(/^\w+ =/, `${new Intl.ListFormat('nb').format(clue.of.map(name))} er sifrene i svaret på`)
    : clueText(clue);
  return `${line.replaceAll('+', 'pluss').replaceAll('−', 'minus').replaceAll('×', 'ganger').replace('=', 'er')}.`;
}

export const TASK = 'Finn koden. Alle lampene skal lyse.';

export function result(met: readonly boolean[], { code, clues }: Vault, tried: readonly number[]): string {
  const lit = met.filter(Boolean).length;
  if (lit === met.length) return `Døra er åpen! Koden er ${code.join('')}.`;
  const [only] = clues;
  // With one number on all the dials, the lamp alone would say too little.
  if (clues.length === 1 && only?.kind === 'number') {
    const off = readAs(only.of, tried) - calculate(only.sign, only.a, only.b);
    return `Hjulene viser ${tried.join('')}. Det er ${Math.abs(off)} for ${off < 0 ? 'lite' : 'mye'}.`;
  }
  return lit === 0 ? 'Ingen lamper lyser ennå.' : `${lit} av ${met.length} lamper lyser.`;
}
