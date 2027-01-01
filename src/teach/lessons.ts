import type { Language } from '../language';
import { problemText } from '../maths';
import type { Problem } from '../maths';
import { bar, equalBars, halves, rowsIn, timesField } from './fields';
import { empty, fill } from './frames';
import { jumpBy, jumpTo, nearest, placeOn } from './jumps';
import { holds, tells } from './lesson';
import type { Lesson, Mark, Step } from './lesson';
import { sayLine, WORDS } from './words';

type Words = (typeof WORDS)['nb'];
/** One sentence of `WORDS`, with its numbers. */
type Sentence = {
  [K in keyof Words]: Words[K] extends string ? K : Words[K] extends (...args: infer A) => string ? readonly [K, ...A] : never;
}[keyof Words];

/** A lesson before it is checked that its help holds no answer, and before it has a language. */
export interface Draft {
  help: {
    marks: readonly Mark[];
    /** What may stand under the picture, the best first. The first that does not tell the answer is used. */
    lines: readonly string[];
    /** Equations that are said before that line. */
    says?: readonly string[];
    words: readonly Sentence[];
  };
  steps: readonly Step[];
}

function sentence(said: Sentence, language: Language): string {
  const words = WORDS[language] as unknown as Record<string, string | ((...args: readonly (string | number | boolean)[]) => string)>;
  const [key, ...args] = typeof said === 'string' ? [said] : said;
  const found = words[key]!;
  return typeof found === 'string' ? found : found(...args);
}

/** Leaves out every number from the help that would be the answer, wherever it stands, and gives the rest its words. */
function finish({ help, steps }: Draft, language: Language, secret: (words: string) => boolean): Lesson {
  const chosen = help.lines.find((line) => !secret(line)) ?? '';
  // A picture that asks in words needs no equation said after it.
  const last = /^\d*$/.test(chosen) || (chosen.endsWith('≈ ?') && help.words.length > 0) ? '' : sayLine(chosen, language);
  const words = help.words
    // "Then the rest" says nothing when the first part could not be shown.
    .filter((said) => typeof said !== 'string' || !['rest', 'takeRest'].includes(said) || chosen === help.lines[0])
    .map((said) => sentence(said, language));
  const before = (help.says ?? []).map((line) => sayLine(line, language));
  const says = last.endsWith('?') ? [...before, ...words, last] : [...before, last, ...words];
  const spoken = steps.map(({ line }) => line).filter((line, i, all) => /[=≈]/.test(line) && !line.includes('?') && line !== all[i - 1]);
  return {
    help: {
      marks: help.marks.filter((mark) => mark.kind !== 'text' || !secret(mark.text)),
      line: chosen,
      says: says.filter((part) => part !== '' && !secret(part)).join(' '),
    },
    show: { steps, says: spoken.map((line) => sayLine(line, language)).join(' ') },
  };
}

/** A whole number is near another one when the way between them is short enough to count. */
const near = (a: number, b: number): boolean => a - b > 0 && a - b <= (a > 100 ? 30 : 10);

/** To the nearest ten. Halfway goes up, as in `src/maths`. */
const toTen = (n: number): number => Math.floor(n / 10 + 0.5) * 10;

function draft(problem: Problem): Draft {
  const { operation, a, b, c, missing, answer } = problem;
  const asks = problemText(problem);
  const whole = problemText(problem, String(answer));
  const small = Math.max(a, b, c) <= 20;
  const add = (x: number, y: number, asked = asks): Draft => {
    const [from, more] = x >= y ? [x, y] : [y, x];
    return small ? fill(from, from + more, asked, whole, false) : jumpBy(from, more, 1, asked, whole);
  };
  const distance = (from: number, to: number): Draft => (from === to ? jumpBy(from, 0, 1, asks, whole) : jumpTo(from, to, `${from} + ? = ${to}`, whole));

  switch (operation) {
    case 'plus': {
      if (missing === 'c') return add(a, b);
      const known = missing === 'a' ? b : a;
      return small ? fill(known, c, asks, whole, true) : distance(known, c);
    }
    case 'minus':
      if (missing === 'a') return add(c, b, `${c} + ${b} = ?`);
      if (small) return empty(a, c, asks, whole, missing === 'b');
      if (missing === 'b') return distance(c, a);
      return near(a, b) ? distance(b, a) : jumpBy(a, b, -1, asks, whole);
    case 'times':
      return missing === 'c' ? timesField(a, b, asks, whole) : rowsIn(c, missing === 'a' ? b : a, asks, whole);
    case 'divide':
      return missing === 'a' ? timesField(b, c, asks, whole) : rowsIn(a, missing === 'c' ? b : c, asks, whole);
    case 'double':
      return halves(a, missing === 'c', asks, whole);
    case 'halve':
      return halves(c, missing === 'a', asks, whole);
    case 'round':
      return nearest(a, b, c, asks, whole);
    case 'estimate-plus':
    case 'estimate-minus': {
      const [x, y] = [toTen(a), toTen(b)];
      const way = operation === 'estimate-plus' ? 1 : -1;
      const sign = way > 0 ? '+' : '−';
      const about = jumpBy(x, y, way, asks, problemText(problem, String(x + way * y)));
      const rounded = [`${a} ≈ ${x}`, `${b} ≈ ${y}`];
      const [first, ...rest] = about.steps;
      return {
        help: { ...about.help, lines: [`${x} ${sign} ${y} = ?`, ...rounded, asks], says: rounded },
        steps: [{ marks: first!.marks, line: rounded[0]! }, { marks: [], line: rounded[1]! }, ...rest],
      };
    }
  }
}

/** The picture for any problem from `src/maths`, wherever its missing number is. */
export function lessonOf(problem: Problem, language: Language): Lesson {
  return finish(draft(problem), language, (words) => tells(problem, words));
}

/** Two sides that are equal, with one number missing: `known + ? = x + y`. */
export function balanceLesson(known: number, x: number, y: number, language: Language): Lesson {
  const whole = x + y;
  const rest = whole - known;
  const bars = equalBars(x, y, known, rest);
  const asks = `${known} + ? = ${x} + ${y}`;
  return finish({
    help: { marks: [...bars.above, ...bars.known, ...bars.rest('open')], lines: [`${known} + ? = ${whole}`, asks], says: [`${x} + ${y} = ${whole}`], words: [] },
    steps: [
      { marks: bars.above, line: `${x} + ${y} = ${whole}` },
      { marks: bars.known, line: `${known} + ? = ${whole}` },
      { marks: bars.rest('full'), line: `${known} + ${rest} = ${whole}` },
      { marks: [], line: `${known} + ${rest} = ${x} + ${y}` },
    ],
  }, language, (said) => holds([known, x, y].includes(rest) ? [] : [rest], said));
}

/** Where a number is on a line from 0 to `max` that shows only its two ends. */
export function lineLesson(number: number, max: number, language: Language): Lesson {
  const lesson = finish(placeOn(number, max), language, () => false);
  // One jump alone has no equation to say.
  return lesson.show.says === '' ? { ...lesson, show: { ...lesson.show, says: sentence(['jump', number], language) } } : lesson;
}

/**
 * The picture for several numbers that make one sum, such as beams in an opening. `known` are the parts that are there
 * already, and `rest` one way to fill what is left. When nothing is there, and there is more than one part to find, the help gives
 * the first of them. What the help gives must be something the player can use.
 */
export function partsLesson(whole: number, known: readonly number[], rest: readonly number[], language: Language): Lesson {
  // One given part must not be the same number as what is left, or it tells that too.
  const gives = known.length > 0 || rest.length < 2 ? -1 : rest.findIndex((size, i) => !rest.some((other, j) => j !== i && other === size) && 2 * size !== whole);
  const given = [...known, ...(gives < 0 ? [] : [rest[gives]!])];
  const left = rest.filter((_, i) => i !== gives);
  const missing = left.reduce((sum, size) => sum + size, 0);
  const question = `${[...given, '?'].join(' + ')} = ${whole}`;
  const secret = [missing, ...left].filter((n) => n !== whole && !known.includes(n));
  // In the help the rest is one empty place, so that not even the number of parts is told.
  const help = bar(whole, [...given.map((size) => ({ size, known: true })), { size: missing, known: false }], 'open');
  const all = [...given, ...left];
  const done = bar(whole, all.map((size, i) => ({ size, known: i < known.length })), 'full');
  let sum = 0;
  const steps = all.map((size, i): Step => {
    sum += size;
    return { marks: [...(i === 0 ? done.frame : []), ...done.parts[i]!], line: i === 0 ? String(size) : `${sum - size} + ${size} = ${sum}` };
  });
  const words: Sentence[] = given.length > 0 ? [['partOf', whole, given.join(' + ')]] : [['whole', whole]];
  const lesson = finish(
    { help: { marks: [...help.frame, ...help.parts.flat()], lines: [question], words }, steps: [...steps, { marks: [], line: `${all.join(' + ')} = ${whole}` }] },
    language, (said) => holds(secret, said),
  );
  return { ...lesson, help: { ...lesson.help, says: words.map((said) => sentence(said, language).replaceAll('+', WORDS[language].signs['+']!)).join(' ') } };
}
