import { box, HIGH, line, range, text } from './lesson';
import type { Look, Mark, Step, Tone } from './lesson';
import type { Draft } from './lessons';

/** Rows and columns for the tables, split where it is easy, and two equal halves for doubling. */

const PLATE = 16;
/** Between two blocks of rows. */
const SEAM = 6;

interface Block { rows: number; label: string; tone: Tone; look: Look }

/** Blocks of equal rows below each other, each with its sum beside it. The marks of each block are apart. */
function field(blocks: readonly Block[], columns: number, side = ''): Mark[][] {
  const rows = blocks.reduce((sum, block) => sum + block.rows, 0);
  const gaps = (blocks.length - 1) * SEAM;
  const high = Math.min(15, (HIGH - 4 - gaps) / rows);
  const wide = columns * PLATE + (columns > 5 ? 4 : 0);
  const left = (340 - wide - 110 + (side ? 20 : 0)) / 2;
  let y = (HIGH - rows * high - gaps) / 2;
  return blocks.map((block, i) => {
    const top = y;
    y += block.rows * high + SEAM;
    return [
      ...range(0, block.rows * columns).map((n) => {
        const column = n % columns;
        return box(left + column * PLATE + (column > 4 ? 4 : 0), top + Math.floor(n / columns) * high, PLATE - 2, high - 2, block.tone, block.look);
      }),
      text(left + wide + 14, Math.min(HIGH - 5, top + (block.rows * high) / 2 + 4), block.label, block.tone, 'start'),
      ...(side && i === 0 ? [text(left - 12, HIGH / 2 + 5, side, 'ink', 'end')] : []),
    ];
  });
}

/** How many rows to take at a time, so that each part is easy. */
const PARTS: Readonly<Record<number, readonly number[]>> = { 2: [1, 1], 3: [2, 1], 4: [2, 2], 5: [2, 2, 1], 6: [5, 1], 7: [5, 2], 8: [5, 3] };

/** Which number is split, as rows, and which stays, as columns. */
function turned(a: number, b: number): [rows: number, columns: number] {
  // What is easy to count by stays whole. Nine is ten less one. Otherwise the smaller number is split.
  // One row is one row, and tens are counted in rows of ten.
  for (const easy of [1, 10]) if (a === easy || b === easy) return (a === easy) === (easy === 10) ? [b, a] : [a, b];
  if (a === 9 || b === 9) return a === 9 ? [a, b] : [b, a];
  if (a === 2 || b === 2) return a === 2 ? [a, b] : [b, a];
  if (a === 5 || b === 5) return b === 5 ? [a, b] : [b, a];
  return a <= b ? [a, b] : [b, a];
}

export function timesField(a: number, b: number, asks: string, whole: string): Draft {
  const [rows, columns] = turned(a, b);
  if (columns === 10 || rows === 1) {
    const all = (look: Look): Mark[] => field([{ rows, label: '', tone: 'first', look }], columns).flat();
    return { help: { marks: all('full'), lines: [asks], words: [] }, steps: [{ marks: all('full'), line: whole }] };
  }
  if (rows === 9) {
    const blocks = (look: Look) => field([
      { rows: 9, label: `10 × ${columns} = ${10 * columns}`, tone: 'first', look: 'full' },
      { rows: 1, label: `− ${columns}`, tone: 'first', look },
    ], columns);
    const [nine, last] = blocks('full');
    return {
      help: { marks: blocks('marked').flat(), lines: [`${10 * columns} − ${columns} = ?`, asks], says: [`10 × ${columns} = ${10 * columns}`], words: [['tenLessOne', columns]] },
      steps: [
        { marks: [...nine!, ...last!.filter((mark) => mark.kind !== 'text')], line: `10 × ${columns} = ${10 * columns}` },
        { marks: blocks('gone')[1]!, line: `${10 * columns} − ${columns} = ${9 * columns}` },
        { marks: [], line: whole },
      ],
    };
  }
  const parts = PARTS[rows]!;
  const sums = parts.map((part) => part * columns);
  const labels = parts.map((part, i) => (part === 1 ? String(columns) : `${part} × ${columns} = ${sums[i]}`));
  const blocks = field(parts.map((part, i) => ({ rows: part, label: labels[i]!, tone: i % 2 ? 'second' : 'first', look: 'full' })), columns);
  return {
    help: { marks: blocks.flat(), lines: [`${sums.join(' + ')} = ?`, asks], says: labels.filter((_, i) => parts[i] !== 1 && parts.indexOf(parts[i]!) === i), words: [] },
    steps: [
      ...blocks.map((marks, i): Step => ({ marks, line: labels[i]! })),
      { marks: [], line: `${sums.join(' + ')} = ${a * b}` },
      { marks: [], line: whole },
    ],
  };
}

/** How many rows of `each` there are in `all`: some that are easy first, and then the rest. */
export function rowsIn(all: number, each: number, asks: string, whole: string): Draft {
  const rows = all / each;
  const first = rows > 5 ? 5 : rows > 2 ? 2 : 0;
  if (first === 0) {
    const marks = (look: Look, label: string, side: string) => field([{ rows, label, tone: 'first', look }], each, side).flat();
    const sum = `? × ${each} = ${all}`;
    return {
      help: { marks: marks('open', sum, ''), lines: [asks], words: [['rowsLeft', each]] },
      steps: [{ marks: marks('open', '', ''), line: asks }, { marks: marks('full', `${rows} × ${each} = ${all}`, ''), line: whole }],
    };
  }
  const rest = all - first * each;
  const blocks = (look: Look, label: string, side: string) => field([
    { rows: first, label: `${first} × ${each} = ${first * each}`, tone: 'first', look: 'full' },
    { rows: rows - first, label, tone: 'second', look },
  ], each, side);
  const shown = blocks('full', `${rows - first} × ${each} = ${rest}`, '');
  return {
    help: {
      marks: blocks('open', `? × ${each} = ${rest}`, '?').flat(),
      lines: [`${all} − ${first * each} = ${rest}`, asks],
      says: [`${first} × ${each} = ${first * each}`],
      words: [['rowsLeft', each]],
    },
    steps: [
      { marks: shown[0]!, line: `${first} × ${each} = ${first * each}` },
      { marks: shown[1]!, line: `${rows - first} × ${each} = ${rest}` },
      { marks: [], line: `${first} + ${rows - first} = ${rows}` },
      { marks: [], line: whole },
    ],
  };
}

const BAR = 300;
const ROW = 24;

/** One of two equal parts as a bar, with a mark for every one or every ten. */
function half(row: number, from: number, to: number, all: number, tone: Tone, look: Look): Mark[] {
  const unit = all > 10 ? BAR / all : Math.min(28, BAR / all);
  const left = (340 - unit * all) / 2;
  const y = 12 + row * (ROW + 5);
  const step = to - from >= 10 && (to - from) % 10 === 0 ? 10 : 1;
  return range(0, (to - from) / step).map((i) => box(left + (from + i * step) * unit, y, step * unit - (step === 1 && all > 10 ? 1 : 2), ROW, tone, look));
}

/** Two equal parts, each of them split the same way. `known` is the part when it is doubled, null when it is to be found. */
export function halves(part: number, doubled: boolean, asks: string, whole: string): Draft {
  const all = 2 * part;
  // Five is a hand, and whole tens are easy. For halving, what is split must be even.
  const first = doubled
    ? part > 10 ? Math.floor(part / 10) * 10 : part > 5 && part < 10 ? 5 : 0
    : all > 20 ? Math.floor(all / 20) * 10 : all > 10 && all < 20 ? 5 : 0;
  const rest = part - first;
  const unit = part > 10 ? BAR / part : Math.min(28, BAR / part);
  const left = (340 - unit * part) / 2;
  if (first === 0 || rest === 0) {
    const row = (at: number, look: Look) => half(at, 0, part, part, at ? 'second' : 'first', look);
    return {
      help: { marks: [...row(0, 'full'), ...row(1, doubled ? 'full' : 'open')], lines: [asks], words: ['halves'] },
      steps: [{ marks: row(0, 'full'), line: doubled ? String(part) : asks }, { marks: row(1, 'full'), line: `${part} + ${part} = ${all}` }, { marks: [], line: whole }],
    };
  }
  const block = (from: number, to: number, tone: Tone) => [...half(0, from, to, part, tone, 'full'), ...half(1, from, to, part, tone, 'full')];
  // The sums under the narrow part would run into each other when it is only a few ones wide.
  const near = Math.min(left + (first / 2) * unit, 110);
  const far = Math.min(286, Math.max(left + ((first + part) / 2) * unit, 236));
  const label = (x: number, words: string, tone: Tone) => text(x, 88, words, tone);
  const one = `${first} + ${first} = ${2 * first}`;
  const two = `${rest} + ${rest} = ${2 * rest}`;
  const a = [...block(0, first, 'first'), label(near, one, 'first')];
  const b = [...block(first, part, 'second'), label(far, two, 'second')];
  return {
    help: {
      marks: [...a, ...b],
      lines: [doubled ? `${2 * first} + ${2 * rest} = ?` : `${first} + ${rest} = ?`, asks],
      says: [one, two],
      words: [],
    },
    steps: [
      { marks: a, line: one }, { marks: b, line: two },
      { marks: [], line: doubled ? `${2 * first} + ${2 * rest} = ${all}` : `${first} + ${rest} = ${part}` },
      { marks: [], line: whole },
    ],
  };
}

const BAR_TOP = 36;

/** One length with its parts in it, as with beams, crates and fish. `look` is for those that were not there from the start. */
export function bar(whole: number, parts: readonly { size: number; known: boolean }[], look: 'full' | 'open'): { frame: Mark[]; parts: Mark[][] } {
  const least = 26;
  const free = BAR - parts.length * least;
  let x = 20;
  return {
    frame: [
      line(20, 20, 20, 30), line(320, 20, 320, 30), line(20, 25, 146, 25), line(194, 25, 320, 25),
      text(170, 30, whole),
      line(20, BAR_TOP - 2, 320, BAR_TOP - 2, true), line(20, BAR_TOP + 32, 320, BAR_TOP + 32, true), line(20, BAR_TOP - 2, 20, BAR_TOP + 32, true), line(320, BAR_TOP - 2, 320, BAR_TOP + 32, true),
    ],
    parts: parts.map(({ size, known }) => {
      const wide = least + (free * size) / whole;
      const marks = [box(x + 1, BAR_TOP, wide - 2, 30, known ? 'first' : 'second', known ? 'full' : look), text(x + wide / 2, BAR_TOP + 52, known || look === 'full' ? size : '?', known ? 'first' : 'second')];
      x += wide;
      return marks;
    }),
  };
}

/** Two lengths that are equal, one above the other: `x + y` above, and `known` with something more below. */
export function equalBars(x: number, y: number, known: number, rest: number): { above: Mark[]; known: Mark[]; rest: (look: 'full' | 'open') => Mark[] } {
  const unit = BAR / (x + y);
  const piece = (row: number, from: number, size: number, label: string | number, tone: Tone, look: Look = 'full'): Mark[] => (size === 0 ? [] : [
    box(20 + from * unit + 1, row ? 52 : 22, size * unit - 2, 26, tone, look),
    text(20 + (from + size / 2) * unit, row ? 95 : 16, label, tone),
  ]);
  return {
    above: [...piece(0, 0, x, x, 'first'), ...piece(0, x, y, y, 'first')],
    known: piece(1, 0, known, known, 'first'),
    rest: (look) => piece(1, known, rest, look === 'full' ? rest : '?', 'second', look),
  };
}
