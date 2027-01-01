import { line, range, text } from './lesson';
import type { Mark, Step } from './lesson';
import type { Draft } from './lessons';

/**
 * Jumps on a number line without a scale, as it is drawn by hand: every jump has room for its number, and the long ones are
 * longer. Small marks show how many tens or ones a jump is.
 */

const LEFT = 26;
const LONG = 288;
const LEAST = 50;
const Y = 64;

type Jump = readonly [from: number, to: number];

const unitOf = (size: number): number => (size % 100 === 0 ? 100 : size % 10 === 0 ? 10 : 1);

/** Hundreds, then tens, then ones. The last of them stops at the whole ten or hundred it crosses. */
function byPlace(from: number, size: number, way: 1 | -1): Jump[] {
  const jumps: Jump[] = [];
  let at = from;
  const parts = [100, 10, 1].map((unit) => [unit, (Math.floor(size / unit) % 10) * unit + (unit === 100 && size === 1000 ? 1000 : 0)] as const).filter(([, part]) => part > 0);
  parts.forEach(([unit, part], i) => {
    const big = unit * 10;
    const into = way > 0 ? (big - (at % big)) % big : at % big;
    if (i === parts.length - 1 && unit < 100 && into > 0 && into < part) {
      jumps.push([at, at + way * into]);
      at += way * into;
      part -= into;
    }
    jumps.push([at, at + way * part]);
    at += way * part;
  });
  return jumps;
}

/** Up to the next whole ten or hundred, then as many whole ones as there is room for, and then the rest. */
function between(from: number, to: number): Jump[] {
  for (const unit of [100, 10]) {
    const up = Math.ceil(from / unit) * unit;
    const down = Math.floor(to / unit) * unit;
    if (up > down || (up === down && (up === from || up === to) && unit === 100)) continue;
    return ([[from, up], [up, down], [down, to]] as const).filter(([a, b]) => b > a);
  }
  return [[from, to]];
}

/** Where every number of the jumps stands. */
function placesOf(jumps: readonly Jump[]): Map<number, number> {
  const ordered = jumps.map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as const).sort((p, q) => p[0] - q[0]);
  const total = ordered.reduce((sum, [a, b]) => sum + b - a, 0);
  const free = LONG - ordered.length * LEAST;
  const places = new Map<number, number>();
  let x = LEFT;
  for (const [a, b] of ordered) {
    places.set(a, x);
    x += LEAST + (free * (b - a)) / total;
    places.set(b, x);
  }
  return places;
}

const sizeOf = ([from, to]: Jump): string => (to > from ? `+${to - from}` : `−${from - to}`);

function draw(jump: Jump, places: Map<number, number>, look: 'full' | 'open', label: string): Mark[] {
  const [from, to] = jump.map((n) => places.get(n)!) as [number, number];
  const size = Math.abs(jump[1] - jump[0]);
  const parts = size / unitOf(size);
  const high = Math.min(36, 16 + Math.abs(to - from) * 0.16);
  return [
    ...range(1, parts).map((i) => line(from + ((to - from) * i) / parts, Y - 3, from + ((to - from) * i) / parts, Y + 3)),
    { kind: 'jump', x: from, toX: to, y: Y - 5, high, look },
    text((from + to) / 2, Y - 11 - high, label, 'second'),
  ];
}

const stand = (places: Map<number, number>, n: number, label: string | number = n): Mark[] => [
  line(places.get(n)!, Y - 7, places.get(n)!, Y + 7, true),
  text(places.get(n)!, Y + 25, label),
];

const rail = line(8, Y, 332, Y, true);

/** A number, and how much is added or taken away. */
export function jumpBy(from: number, size: number, way: 1 | -1, asks: string, whole: string): Draft {
  if (size === 0) {
    const marks = [rail, ...stand(new Map([[from, 170]]), from)];
    return { help: { marks, lines: [asks], words: [] }, steps: [{ marks, line: whole }] };
  }
  const jumps = byPlace(from, size, way);
  const places = placesOf(jumps);
  const sum = ([a, b]: Jump, result: string | number = b): string => `${a} ${way > 0 ? '+' : '−'} ${Math.abs(b - a)} = ${result}`;
  const last = jumps.at(-1)!;
  const before = jumps.slice(0, -1);
  return {
    help: {
      marks: [
        rail, ...stand(places, from),
        ...before.flatMap((jump) => [...draw(jump, places, 'full', sizeOf(jump)), ...stand(places, jump[1])]),
        ...draw(last, places, 'open', sizeOf(last)), ...stand(places, last[1], '?'),
      ],
      lines: before.length > 0 ? [sum(last, '?'), asks] : [asks],
      says: before.map((jump) => sum(jump)),
      words: [],
    },
    steps: [
      { marks: [rail, ...stand(places, from)], line: String(from) },
      ...jumps.map((jump): Step => ({ marks: [...draw(jump, places, 'full', sizeOf(jump)), ...stand(places, jump[1])], line: sum(jump) })),
      { marks: [], line: whole },
    ],
  };
}

/** The distance from one number up to another. */
export function jumpTo(from: number, to: number, asks: string, whole: string): Draft {
  const jumps = between(from, to);
  const places = placesOf(jumps);
  const ends = [rail, ...stand(places, from), ...stand(places, to)];
  const sizes = jumps.map(([a, b]) => b - a);
  return {
    help: {
      marks: [
        ...ends,
        ...jumps.slice(0, -1).flatMap((jump) => stand(places, jump[1])),
        // One jump alone is the answer itself.
        ...jumps.flatMap((jump) => draw(jump, places, jumps.length > 1 ? 'full' : 'open', jumps.length > 1 ? sizeOf(jump) : '?')),
      ],
      lines: [asks],
      words: [['jumps', from, to], ...(jumps.length > 1 ? [...sizes.map((size) => ['jump', size] as const), 'addJumps' as const] : [])],
    },
    steps: [
      { marks: ends, line: asks },
      ...jumps.map((jump, i): Step => ({
        marks: [...draw(jump, places, 'full', sizeOf(jump)), ...(i < jumps.length - 1 ? stand(places, jump[1]) : [])],
        line: `${jump[0]} + ${jump[1] - jump[0]} = ${jump[1]}`,
      })),
      ...(jumps.length > 1 ? [{ marks: [], line: `${sizes.join(' + ')} = ${to - from}` }] : []),
      { marks: [], line: whole },
    ],
  };
}

/** The nearest whole ten or hundred. Its two ends have no numbers in the help, because one of them is the answer. */
export function nearest(number: number, unit: number, answer: number, asks: string, whole: string): Draft {
  const low = Math.floor(number / unit) * unit;
  const middle = low + unit / 2;
  const at = (n: number): number => 30 + ((n - low) / unit) * 280;
  const base = [
    rail,
    ...range(0, 11).map((i) => line(at(low + (i * unit) / 10), Y - 4, at(low + (i * unit) / 10), Y + 4)),
    line(at(low), Y - 10, at(low), Y + 10, true), line(at(low + unit), Y - 10, at(low + unit), Y + 10, true), line(at(middle), Y - 8, at(middle), Y + 8, true),
    text(at(middle), Y + 25, middle),
    { kind: 'dot', x: at(number), y: Y, r: 6, tone: 'first', look: 'full' } as const,
    text(at(number), Y - 24, number, 'first'),
  ];
  const ends = [text(at(low), Y + 25, low), text(at(low + unit), Y + 25, low + unit)];
  return {
    help: { marks: base, lines: [asks], words: [['middle', middle], number === middle ? 'up' : ['nearest', number, unit === 10]] },
    steps: [
      { marks: [...base, ...ends], line: asks },
      ...(number === middle ? [] : [{
        marks: [{ kind: 'jump', x: at(number), toX: at(answer), y: Y - 5, high: 14, look: 'full' } as const],
        line: answer > number ? `${number} + ${answer - number} = ${answer}` : `${number} − ${number - answer} = ${answer}`,
      }]),
      { marks: number === middle ? [{ kind: 'jump', x: at(number), toX: at(answer), y: Y - 5, high: 14, look: 'full' }] : [], line: whole },
    ],
  };
}

/** Where a number is on a line that shows only its two ends. The help marks the middle and the steps between. */
export function placeOn(number: number, max: number): Draft {
  const at = (n: number): number => 26 + (n / max) * LONG;
  const unit = max > 20 ? max / 10 : 5;
  const ends = [rail, line(at(0), Y - 9, at(0), Y + 9, true), line(at(max), Y - 9, at(max), Y + 9, true), text(at(0), Y + 25, 0), text(at(max), Y + 25, max)];
  const middle = number === max / 2 ? [] : [line(at(max / 2), Y - 8, at(max / 2), Y + 8, true), text(at(max / 2), Y + 25, max / 2)];
  const ticks = range(1, max / unit).map((i) => line(at(i * unit), Y - 5, at(i * unit), Y + 5));
  const tens = number - (number % 10);
  const jump = (from: number, to: number, label: number): Mark[] => {
    const high = Math.min(30, 10 + (at(to) - at(from)) * 0.16);
    return [{ kind: 'jump', x: at(from), toX: at(to), y: Y - 5, high, look: 'full' }, ...(at(to) - at(from) > 40 ? [text((at(from) + at(to)) / 2, Y - 11 - high, `+${label}`, 'second')] : [])];
  };
  return {
    help: { marks: [...ends, ...ticks, ...middle], lines: [String(number)], words: [...(middle.length > 0 ? [['middle', max / 2] as const] : []), ['where', number]] },
    steps: [
      { marks: [...ends, ...ticks, ...middle], line: String(number) },
      ...(tens > 0 && tens < number
        ? [{ marks: jump(0, tens, tens), line: String(tens) }, { marks: jump(tens, number, number - tens), line: `${tens} + ${number - tens} = ${number}` }]
        : number > 0 ? [{ marks: jump(0, number, number), line: String(number) }] : []),
      { marks: [{ kind: 'dot', x: at(number), y: Y, r: 6, tone: 'first', look: 'full' }], line: String(number) },
    ],
  };
}
