import type { Language } from '../language';

const nb = {
  /** Signs as words, for the voice. */
  signs: { '+': 'pluss', '−': 'minus', '×': 'ganger', ':': 'delt på', '=': 'er', '≈': 'er omtrent', '?': 'hva' } as Readonly<Record<string, string>>,
  whatIs: (sum: string): string => `Hva er ${sum}?`,
  same: 'er like mye som',
  rest: 'Så kommer resten.',
  takeRest: 'Så tar du bort resten.',
  jumps: (from: number, to: number): string => `Hopp fra ${from} til ${to}.`,
  jump: (size: number): string => `Ett hopp er ${size}.`,
  addJumps: 'Legg sammen hoppene.',
  tenLessOne: (row: number): string => `Det er én rad på ${row} for mye.`,
  rowsLeft: (each: number): string => `Hvor mange rader med ${each} blir det?`,
  halves: 'To like store deler.',
  middle: (middle: number): string => `Midt imellom er ${middle}.`,
  nearest: (number: number, ten: boolean): string => `Hvilken hele ${ten ? 'tier' : 'hundrer'} er nærmest ${number}?`,
  up: 'Midt imellom går oppover.',
  where: (number: number): string => `Hvor er ${number}?`,
  partOf: (whole: number, parts: string): string => `Hele lengden er ${whole}. ${parts} er på plass. Hva mangler?`,
  whole: (whole: number): string => `Hele lengden er ${whole}.`,
};

const en: typeof nb = {
  signs: { '+': 'plus', '−': 'minus', '×': 'times', ':': 'divided by', '=': 'is', '≈': 'is about', '?': 'what' },
  whatIs: (sum) => `What is ${sum}?`,
  same: 'is the same as',
  rest: 'Then comes the rest.',
  takeRest: 'Then take away the rest.',
  jumps: (from, to) => `Jump from ${from} to ${to}.`,
  jump: (size) => `One jump is ${size}.`,
  addJumps: 'Add the jumps together.',
  tenLessOne: (row) => `That is one row of ${row} too many.`,
  rowsLeft: (each) => `How many rows of ${each} will there be?`,
  halves: 'Two equal parts.',
  middle: (middle) => `Halfway is ${middle}.`,
  nearest: (number, ten) => `Which whole ${ten ? 'ten' : 'hundred'} is nearest to ${number}?`,
  up: 'Halfway goes up.',
  where: (number) => `Where is ${number}?`,
  partOf: (whole, parts) => `The whole length is ${whole}. ${parts} is in place. What is missing?`,
  whole: (whole) => `The whole length is ${whole}.`,
};

export const WORDS = { nb, en };

/** An equation as it is said: `8 + 2 = 10` is "8 pluss 2 er 10." */
export function sayLine(written: string, language: Language): string {
  const { signs, whatIs, same } = WORDS[language];
  const words = (part: string): string => part.replace(/[+−×:=≈?]/g, (sign) => signs[sign]!);
  const asks = written.match(/^([^?]*) = \?$/);
  if (asks) return whatIs(words(asks[1]!));
  const said = words(written.replace(/=(?= \d+ \+)/, same)).replace(/ kr$/, ' kroner');
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}${written.includes('?') ? '?' : '.'}`;
}
