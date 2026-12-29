import type { Text } from '../language';
import { calculate, toProblem } from './problem';
import type { Equation, Operation, Place, Problem } from './problem';
import type { Rng } from './random';

type Table = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type SkillId =
  | 'bonds20' | 'plus20' | 'minus20' | 'missing20'
  | 'doubles' | 'halves'
  | 'bonds100' | 'plus100' | 'minus100' | 'missing100'
  | `table${Table}` | `divide${Table}`
  | 'money100' | 'round100' | 'estimate100'
  | 'plus1000' | 'minus1000' | 'money1000';

/** Skills are shown to adults, and paid, by topic. */
export type TopicId = 'to20' | 'to100' | 'doubling' | 'tables' | 'division' | 'money' | 'to1000' | 'estimating';

export const TOPICS: Readonly<Record<TopicId, Text>> = {
  to20: { nb: 'Pluss og minus til 20', en: 'Plus and minus to 20' },
  to100: { nb: 'Pluss og minus til 100', en: 'Plus and minus to 100' },
  doubling: { nb: 'Dobling og halvering', en: 'Doubling and halving' },
  tables: { nb: 'Gangetabellen', en: 'Times tables' },
  division: { nb: 'Deling', en: 'Division' },
  money: { nb: 'Penger', en: 'Money' },
  to1000: { nb: 'Pluss og minus til 1000', en: 'Plus and minus to 1000' },
  estimating: { nb: 'Runde av og anslå', en: 'Rounding and estimating' },
};

/** Makes one equation for a fact. */
type Maker = (rng: Rng) => Equation;

export interface Skill {
  id: SkillId;
  topic: TopicId;
  /** Shown to adults. */
  name: Text;
  /** Every number in a problem is from 0 to this. */
  max: number;
  /** Opens by itself when all of these stick. */
  after: readonly SkillId[];
  /** What can be remembered, from easy to hard, with how to make a problem of it. */
  facts: ReadonlyMap<string, Maker>;
  /** The same facts in three equal parts: easy, middle and hard. Some of each must stick. */
  bands: readonly (readonly string[])[];
}

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Draws until the numbers fit. Every use below fits often, so running out means a mistake in this file. */
function draw(make: () => [number, number], fits: (a: number, b: number) => boolean): [number, number] {
  for (let tries = 0; tries < 2000; tries += 1) {
    const [a, b] = make();
    if (fits(a, b)) return [a, b];
  }
  throw new Error('No numbers fit');
}

const equation = (operation: Operation, a: number, b: number, more: Partial<Equation> = {}): Equation => ({
  operation, a, b, c: calculate(operation, a, b), ...more,
});

const ones = (n: number): number => n % 10;
const tens = (n: number): number => n % 100;

/** Plus and minus where one sort of numbers is one fact, because there are too many pairs to remember each. */
interface Sort {
  a: readonly [from: number, to: number, step?: number];
  b: readonly [from: number, to: number, step?: number];
  /** Whether a ten or hundred is crossed. Left out: does not matter. */
  crosses?: boolean;
}

const from = (rng: Rng, [low, high, step = 1]: Sort['a']): number => rng.int(low / step, high / step) * step;

function sorted(operation: 'plus' | 'minus', max: number, sorts: Record<string, Sort>, more: Partial<Equation> = {}): [string, Maker][] {
  return Object.entries(sorts).map(([name, sort]) => [
    `${operation}${max}/${name}`,
    (rng) => {
      const [a, b] = draw(
        () => [from(rng, sort.a), from(rng, sort.b)],
        (x, y) => {
          const result = calculate(operation, x, y);
          if (result < 0 || result > max) return false;
          if (sort.crosses === undefined) return true;
          const crossed = operation === 'plus'
            ? ones(x) + ones(y) >= 10 || (max > 100 && tens(x) + tens(y) >= 100)
            : ones(x) < ones(y) || (max > 100 && tens(x) < tens(y));
          return crossed === sort.crosses;
        },
      );
      return equation(operation, a, b, more);
    },
  ]);
}

/** Shows the smaller number first half the time, so that 3 + 8 and 8 + 3 are the same fact. */
const eitherWay = (rng: Rng, operation: Operation, a: number, b: number): Equation =>
  rng.chance(0.5) ? equation(operation, a, b) : equation(operation, b, a);

/** Crossing ten, as in 7 + 8, is the hard part, so those come last. */
const plusFacts = range(1, 10)
  .flatMap((a) => range(a, 10).map((b) => ({ a, b, over: a < 10 && b < 10 && a + b > 10 })))
  .sort((x, y) => x.a + x.b - (y.a + y.b));
const plusFact = ({ a, b }: { a: number; b: number }): [string, Maker] => [`${a}+${b}`, (rng) => eitherWay(rng, 'plus', a, b)];

const plus20: [string, Maker][] = [
  ...plusFacts.filter(({ over }) => !over).map(plusFact),
  ['plus20/teens', (rng) => {
    const a = rng.int(11, 19);
    return eitherWay(rng, 'plus', a, rng.int(1, 20 - a));
  }],
  ...plusFacts.filter(({ over }) => over).map(plusFact),
];

const minusFacts = range(1, 10)
  .flatMap((b) => range(1, 10).map((c) => ({ a: b + c, b, over: b < 10 && c < 10 && b + c > 10 })))
  .sort((x, y) => x.a - y.a);
const minusFact = ({ a, b }: { a: number; b: number }): [string, Maker] => [`${a}-${b}`, () => equation('minus', a, b)];

const minus20: [string, Maker][] = [
  ...minusFacts.filter(({ over }) => !over).map(minusFact),
  ['minus20/teens', (rng) => {
    const a = rng.int(12, 20);
    return equation('minus', a, rng.int(1, a - 11));
  }],
  ...minusFacts.filter(({ over }) => over).map(minusFact),
];

const bond = (whole: number, part: number): Equation => equation('plus', part, whole - part, { missing: 'b' });

const bonds20: [string, Maker][] = [
  ...range(1, 9).map((part): [string, Maker] => [`10=${part}+?`, () => bond(10, part)]),
  ...range(1, 19).map((part): [string, Maker] => [`20=${part}+?`, () => bond(20, part)]),
];

const bonds100: [string, Maker][] = [
  ['100/tens', (rng) => bond(100, rng.int(1, 9) * 10)],
  ['100/fives', (rng) => bond(100, rng.int(0, 9) * 10 + 5)],
  ['100/near', (rng) => bond(100, rng.int(91, 99))],
  ['100/any', (rng) => bond(100, rng.int(1, 9) * 10 + rng.int(1, 9))],
];

const MISSING_FORMS = [
  ['plus', 'b'],
  ['plus', 'a'],
  ['minus', 'b'],
] as const satisfies readonly (readonly [Operation, Place])[];

function missing(max: 20 | 100): [string, Maker][] {
  const sizes = max === 20 ? ([['small', 10, 1], ['big', 20, 1]] as const) : ([['tens', 100, 10], ['any', 100, 1]] as const);
  return sizes.flatMap(([size, most, step]) =>
    MISSING_FORMS.map(([operation, place]): [string, Maker] => [
      `missing${max}/${operation}-${place}-${size}`,
      (rng) => {
        const part = rng.int(1, most / step - 1) * step;
        const other = rng.int(1, (most - part) / step) * step;
        return operation === 'plus'
          ? equation('plus', part, other, { missing: place })
          : equation('minus', part + other, other, { missing: place });
      },
    ]),
  );
}

const kr = { unit: 'kr' } as const;

/** Notes that change is given from. */
const NOTES = [20, 50, 100, 200, 500, 1000];

/** What comes up when something is bought: adding, change from a note, finding what is left to pay, and a price that is cut. */
const money = (max: 100 | 1000): [string, Maker][] => {
  const parts = (rng: Rng): [number, number] => {
    const price = rng.int(max / 5, max);
    const part = rng.int(max / 20, price - max / 20);
    return [part, price - part];
  };
  return [
    [`money${max}/sum`, (rng) => equation('plus', ...parts(rng), kr)],
    [`money${max}/change`, (rng) => {
      const note = rng.pick(NOTES.filter((n) => n <= max && n > max / 10));
      return equation('minus', note, rng.int(1, note - 1), kr);
    }],
    [`money${max}/rest`, (rng) => equation('plus', ...parts(rng), { ...kr, missing: 'b' })],
    [`money${max}/less`, (rng) => {
      const [less, price] = parts(rng);
      return equation('minus', price + less, less, kr);
    }],
  ];
};

const table = (n: Table): [string, Maker][] =>
  [1, 2, 10, 5, 3, 4, 6, 9, 8, 7].map((m) => [tableFact(n, m), (rng) => eitherWay(rng, 'times', n, m)]);

const division = (n: Table): [string, Maker][] =>
  [1, 2, 10, 5, 3, 4, 6, 9, 8, 7].map((m) => [`${n * m}:${n}`, () => equation('divide', n * m, n)]);

/** 7 × 8 and 8 × 7 are one fact, and belong to both tables. */
const tableFact = (a: number, b: number): string => `${Math.min(a, b)}x${Math.max(a, b)}`;

/** From easy to hard. This is also the order the tables open in. */
const TABLE_STEPS: readonly { tables: readonly Table[]; after: readonly SkillId[] }[] = [
  { tables: [2, 10, 5], after: ['doubles'] },
  { tables: [3, 4], after: ['table2', 'table10', 'table5'] },
  { tables: [6, 8], after: ['table3', 'table4'] },
  { tables: [9, 7], after: ['table6', 'table8'] },
];
const TABLE_ORDER = TABLE_STEPS.flatMap((step) => step.tables);

const BANDS = 3;

function bandsOf(facts: readonly string[]): string[][] {
  const start = (band: number): number => Math.ceil((band * facts.length) / BANDS);
  return range(0, BANDS - 1).map((band) => facts.slice(start(band), start(band + 1))).filter((band) => band.length > 0);
}

const skill = (id: SkillId, topic: TopicId, name: Text, max: number, after: readonly SkillId[], facts: [string, Maker][]): Skill => ({
  id, topic, name, max, after, facts: new Map(facts), bands: bandsOf(facts.map(([fact]) => fact)),
});

const LIST: readonly Skill[] = [
  skill('bonds20', 'to20', { nb: 'Tiervenner og tjuevenner', en: 'Number bonds to 10 and 20' }, 20, [], bonds20),
  skill('plus20', 'to20', { nb: 'Pluss til 20', en: 'Plus to 20' }, 20, [], plus20),
  skill('minus20', 'to20', { nb: 'Minus til 20', en: 'Minus to 20' }, 20, [], minus20),
  skill('missing20', 'to20', { nb: 'Finn tallet som mangler, til 20', en: 'Find the missing number, to 20' }, 20, ['bonds20', 'plus20', 'minus20'], missing(20)),

  skill('doubles', 'doubling', { nb: 'Dobling', en: 'Doubling' }, 100, ['plus20'], [
    ...range(1, 10).map((n): [string, Maker] => [`double:${n}`, () => equation('double', n, 2)]),
    ['double/tens', (rng) => equation('double', rng.int(2, 5) * 10, 2)],
    ['double/any', (rng) => equation('double', rng.int(11, 49), 2)],
  ]),
  skill('halves', 'doubling', { nb: 'Halvering', en: 'Halving' }, 100, ['doubles', 'minus20'], [
    ...range(1, 10).map((n): [string, Maker] => [`half:${2 * n}`, () => equation('halve', 2 * n, 2)]),
    ['half/tens', (rng) => equation('halve', rng.int(2, 10) * 10, 2)],
    ['half/any', (rng) => equation('halve', rng.int(11, 49) * 2, 2)],
  ]),

  skill('bonds100', 'to100', { nb: 'Hundrevenner', en: 'Number bonds to 100' }, 100, ['bonds20'], bonds100),
  skill('plus100', 'to100', { nb: 'Pluss til 100', en: 'Plus to 100' }, 100, ['plus20'], sorted('plus', 100, {
    tens: { a: [10, 90, 10], b: [10, 90, 10] },
    'two-one': { a: [21, 98], b: [1, 9], crosses: false },
    'two-tens': { a: [11, 89], b: [10, 80, 10] },
    'two-one-over': { a: [11, 99], b: [2, 9], crosses: true },
    'two-two': { a: [11, 88], b: [11, 88], crosses: false },
    'two-two-over': { a: [11, 89], b: [11, 89], crosses: true },
  })),
  skill('minus100', 'to100', { nb: 'Minus til 100', en: 'Minus to 100' }, 100, ['plus20', 'minus20'], sorted('minus', 100, {
    tens: { a: [20, 100, 10], b: [10, 90, 10] },
    'two-one': { a: [21, 99], b: [1, 9], crosses: false },
    'two-tens': { a: [21, 99], b: [10, 90, 10] },
    'two-one-over': { a: [21, 98], b: [2, 9], crosses: true },
    'two-two': { a: [22, 99], b: [11, 88], crosses: false },
    'two-two-over': { a: [30, 100], b: [11, 89], crosses: true },
  })),
  skill('missing100', 'to100', { nb: 'Finn tallet som mangler, til 100', en: 'Find the missing number, to 100' }, 100, ['missing20', 'bonds100', 'plus100', 'minus100'], missing(100)),
  skill('money100', 'money', { nb: 'Penger til 100 kr', en: 'Money to 100 kr' }, 100, ['plus100', 'minus100'], money(100)),

  ...TABLE_STEPS.flatMap(({ tables, after }) =>
    tables.map((n) => skill(`table${n}`, 'tables', { nb: `${n}-gangen`, en: `${n} times table` }, 100, after, table(n))),
  ),
  ...TABLE_ORDER.map((n) => skill(`divide${n}`, 'division', { nb: `Dele på ${n}`, en: `Divide by ${n}` }, 100, [`table${n}`], division(n))),

  skill('round100', 'estimating', { nb: 'Runde av til nærmeste tier', en: 'Round to the nearest ten' }, 100, ['plus100', 'minus100'], range(1, 9).map((digit): [string, Maker] => [
    `round10/${digit}`, (rng) => equation('round', rng.int(1, 9) * 10 + digit, 10),
  ])),
  skill('estimate100', 'estimating', { nb: 'Anslå til 100', en: 'Estimate to 100' }, 100, ['round100'], [
    ...sorted('plus', 100, { estimate: { a: [11, 85], b: [11, 85] } }, { operation: 'estimate-plus', tolerance: 10 }),
    ...sorted('minus', 100, { estimate: { a: [31, 99], b: [11, 85] } }, { operation: 'estimate-minus', tolerance: 10 }),
  ]),

  skill('plus1000', 'to1000', { nb: 'Pluss til 1000', en: 'Plus to 1000' }, 1000, ['plus100', 'minus100', 'table10'], sorted('plus', 1000, {
    hundreds: { a: [100, 900, 100], b: [100, 900, 100] },
    'three-hundreds': { a: [101, 899], b: [100, 800, 100] },
    'three-tens': { a: [110, 980, 10], b: [10, 90, 10] },
    'three-two': { a: [101, 989], b: [11, 99], crosses: false },
    'three-two-over': { a: [101, 989], b: [11, 99], crosses: true },
    'three-three': { a: [101, 899], b: [101, 899], crosses: false },
    'three-three-over': { a: [101, 899], b: [101, 899], crosses: true },
  })),
  skill('minus1000', 'to1000', { nb: 'Minus til 1000', en: 'Minus to 1000' }, 1000, ['plus100', 'minus100', 'table10'], sorted('minus', 1000, {
    hundreds: { a: [200, 1000, 100], b: [100, 900, 100] },
    'three-hundreds': { a: [201, 999], b: [100, 900, 100] },
    'three-tens': { a: [110, 1000, 10], b: [10, 90, 10] },
    'three-two': { a: [111, 999], b: [11, 99], crosses: false },
    'three-two-over': { a: [101, 999], b: [11, 99], crosses: true },
    'three-three': { a: [201, 999], b: [101, 899], crosses: false },
    'three-three-over': { a: [201, 1000], b: [101, 899], crosses: true },
  })),
  skill('money1000', 'money', { nb: 'Penger til 1000 kr', en: 'Money to 1000 kr' }, 1000, ['money100', 'plus1000', 'minus1000'], money(1000)),
];

const BY_ID = new Map(LIST.map((entry) => [entry.id, entry]));

/** Every skill, in the order they are learned. */
export const SKILLS: readonly Skill[] = LIST;

export const SKILL_IDS: readonly SkillId[] = LIST.map((entry) => entry.id);

export const isSkillId = (id: string): id is SkillId => BY_ID.has(id as SkillId);

export function skillOf(id: SkillId): Skill {
  const found = BY_ID.get(id);
  if (!found) throw new RangeError(`Unknown skill ${id}`);
  return found;
}

/** A problem for a skill. Without a fact, any fact of the skill. */
export function makeProblem(id: SkillId, rng: Rng, fact?: string): Problem {
  const { facts } = skillOf(id);
  const chosen = fact ?? rng.pick([...facts.keys()]);
  const make = facts.get(chosen);
  if (!make) throw new RangeError(`${id} has no fact ${chosen}`);
  return toProblem(id, chosen, make(rng));
}

/**
 * The problem for numbers a game has chosen itself, such as one step on a
 * grid. It finds the skill and the fact, so that the memory learns from it.
 * Whole numbers only: plus and minus from 0 to 1000, times and division within
 * the tables from 1 to 10 (1 × 1 is in no table), doubling and halving with
 * b = 2 and results or halves from 1 to 50. Anything else throws.
 */
export function problemOf(operation: 'plus' | 'minus' | 'times' | 'divide' | 'double' | 'halve', a: number, b: number, place: Place = 'c'): Problem {
  const c = calculate(operation, a, b);
  const made = { operation, a, b, c, missing: place };
  if (operation === 'double' || operation === 'halve') {
    const half = operation === 'double' ? a : c;
    if (b !== 2 || !Number.isInteger(half) || half < 1 || half > 50) throw new RangeError(`Outside the numbers used: ${operation} ${a}`);
    const sort = half <= 10 ? `:${operation === 'double' ? half : 2 * half}` : half % 10 === 0 ? '/tens' : '/any';
    return operation === 'double' ? toProblem('doubles', `double${sort}`, made) : toProblem('halves', `half${sort}`, made);
  }
  const [id, fact] = factOf(operation, a, b, c, place);
  return toProblem(id, fact, made);
}

function factOf(operation: 'plus' | 'minus' | 'times' | 'divide', a: number, b: number, c: number, place: Place): [SkillId, string] {
  const problem = `${a} ${operation} ${b}`;
  if (![a, b, c].every((n) => Number.isInteger(n) && n >= 0 && n <= 1000)) throw new RangeError(`Outside the numbers used: ${problem}`);

  if (operation === 'times' || operation === 'divide') {
    const [x, y] = operation === 'times' ? [a, b] : [b, c];
    const fits = x >= 1 && y >= 1 && x <= 10 && y <= 10;
    // 7 × ? = 56 is known by the same fact as 56 : 7.
    const divisor = operation === 'times' ? { a: b, b: a, c: null }[place] : { a: null, b: c, c: b }[place];
    const divided = TABLE_ORDER.find((n) => n === divisor);
    if (fits && divided) return [`divide${divided}`, `${x * y}:${divided}`];
    const n = TABLE_ORDER.find((candidate) => candidate === x || candidate === y);
    if (fits && n) return [`table${n}`, tableFact(x, y)];
    throw new RangeError(`Outside the tables: ${problem}`);
  }

  const most = Math.max(a, b, c);
  // "? − 4 = 9" is worked out as 9 + 4.
  if (operation === 'minus' && place === 'a') return factOf('plus', c, b, a, 'c');
  if (place !== 'c') {
    if (operation === 'plus') {
      const known = place === 'a' ? b : a;
      if ((c === 10 || c === 20) && known > 0 && known < c) return ['bonds20', `${c}=${known}+?`];
      if (c === 100) return ['bonds100', known % 10 === 0 ? '100/tens' : known % 10 === 5 ? '100/fives' : known > 90 ? '100/near' : '100/any'];
    }
    if (most <= 20) return ['missing20', `missing20/${operation}-${place}-${most <= 10 ? 'small' : 'big'}`];
    if (most <= 100) return ['missing100', `missing100/${operation}-${place}-${a % 10 === 0 && b % 10 === 0 ? 'tens' : 'any'}`];
    // There is no skill for missing numbers above 100: it is the opposite operation.
    return operation === 'plus'
      ? factOf('minus', c, place === 'a' ? b : a, place === 'a' ? a : b, 'c')
      : factOf('minus', a, c, b, 'c');
  }

  if (most <= 20) {
    if (operation === 'plus') {
      return ['plus20', a >= 1 && b >= 1 && a <= 10 && b <= 10 ? `${Math.min(a, b)}+${Math.max(a, b)}` : 'plus20/teens'];
    }
    return ['minus20', b >= 1 && c >= 1 && b <= 10 && c <= 10 ? `${a}-${b}` : 'minus20/teens'];
  }

  const [big, small] = operation === 'plus' && b > a ? [b, a] : [a, b];
  const over = (part: (n: number) => number, whole: number): boolean =>
    operation === 'plus' ? part(big) + part(small) >= whole : part(big) < part(small);
  if (most <= 100) {
    const sort =
      ones(big) === 0 && ones(small) === 0 ? 'tens'
      : small < 10 ? (over(ones, 10) ? 'two-one-over' : 'two-one')
      : ones(small) === 0 ? 'two-tens'
      : over(ones, 10) ? 'two-two-over' : 'two-two';
    return [`${operation}100`, `${operation}100/${sort}`];
  }
  const crosses = over(ones, 10) || over(tens, 100);
  const sort =
    big % 100 === 0 && small % 100 === 0 ? 'hundreds'
    : small % 100 === 0 ? 'three-hundreds'
    : small < 100 && ones(big) === 0 && ones(small) === 0 ? 'three-tens'
    : small < 100 ? (crosses ? 'three-two-over' : 'three-two')
    : crosses ? 'three-three-over' : 'three-three';
  return [`${operation}1000`, `${operation}1000/${sort}`];
}

/** The problem for a sum with kroner, as `problemOf` is for plain numbers. With `place` 'b' it is what is left to pay. */
export function moneyOf(operation: 'plus' | 'minus', a: number, b: number, place: 'b' | 'c' = 'c'): Problem {
  const c = calculate(operation, a, b);
  const most = Math.max(a, b, c);
  if (![a, b, c].every((n) => Number.isInteger(n) && n >= 1) || most > 1000) throw new RangeError(`Outside the numbers used: ${a} ${operation} ${b} kr`);
  const size = most <= 100 ? 100 : 1000;
  const sort = operation === 'plus' ? (place === 'b' ? 'rest' : 'sum') : NOTES.includes(a) ? 'change' : 'less';
  return toProblem(`money${size}`, `money${size}/${sort}`, { operation, a, b, c, missing: place, ...kr });
}
