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
    case 'number': return `AB = ${clue.a} ${SIGN[clue.sign]} ${clue.b}`;
  }
}

/** The same clue for the voice. */
export function clueSpoken(clue: Clue): string {
  if (clue.kind === 'larger') return `${name(clue.dial)} er større enn ${name(clue.than)}.`;
  const line = clueText(clue).replace('AB', 'A og B er sifrene i svaret på').replace('på =', 'på');
  return `${line.replaceAll('+', 'pluss').replaceAll('−', 'minus').replaceAll('×', 'ganger').replace('=', 'er')}.`;
}

export const TASK = 'Finn koden. Alle lampene skal lyse.';

export function result(met: readonly boolean[], { code }: Vault): string {
  const lit = met.filter(Boolean).length;
  if (lit === met.length) return `Døra er åpen! Koden er ${code.join('')}.`;
  return lit === 0 ? 'Ingen lamper lyser ennå.' : `${lit} av ${met.length} lamper lyser.`;
}
