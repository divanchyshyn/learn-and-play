import { dot, line, range } from './lesson';
import type { Look, Mark, Step, Tone } from './lesson';
import type { Draft } from './lessons';

/** Plus and minus to 20, in two frames of ten: the ten is filled, or emptied down to, before the rest. */

const CELL = 30;
const TOP = 20;

const left = (two: boolean, frame: number): number => (two ? 10 + frame * 170 : 95);

const frameOf = (x: number): Mark[] => [
  ...range(0, 6).map((i) => line(x + i * CELL, TOP, x + i * CELL, TOP + 2 * CELL, i % 5 === 0)),
  ...range(0, 3).map((i) => line(x, TOP + i * CELL, x + 5 * CELL, TOP + i * CELL, i % 2 === 0)),
];

const frames = (two: boolean): Mark[] => [...frameOf(left(two, 0)), ...(two ? frameOf(left(two, 1)) : [])];

const dots = (two: boolean, from: number, to: number, tone: Tone, look: Look = 'full'): Mark[] =>
  range(from, to).map((i) => dot(
    left(two, Math.floor(i / 10)) + (i % 5) * CELL + CELL / 2,
    TOP + Math.floor((i % 10) / 5) * CELL + CELL / 2, 11, tone, look,
  ));

/** What goes up from `from` to `to`, with a stop at the ten. */
const stops = (from: number, to: number): number[] => (from < 10 && to > 10 ? [from, 10, to] : [from, to]);

/** From one number up to another. `counted` is for when the distance itself is asked for. */
export function fill(from: number, to: number, asks: string, whole: string, counted: boolean): Draft {
  const two = to > 10;
  const [start, middle, end] = stops(from, to);
  const base = [...frames(two), ...dots(two, 0, from, 'first')];
  if (end === undefined) {
    return {
      help: { marks: [...base, ...dots(two, from, to, 'second', 'open')], lines: [asks], words: [] },
      steps: [{ marks: base, line: String(start) }, { marks: dots(two, from, to, 'second'), line: whole }],
    };
  }
  const steps: Step[] = [
    { marks: base, line: String(start) },
    { marks: dots(two, from, 10, 'second'), line: `${from} + ${10 - from} = 10` },
    { marks: dots(two, 10, to, 'second'), line: `10 + ${to - 10} = ${to}` },
    ...(counted ? [{ marks: [], line: `${10 - from} + ${to - 10} = ${to - from}` }] : []),
    { marks: [], line: whole },
  ];
  return {
    help: {
      marks: [...base, ...dots(two, from, middle!, 'second'), ...dots(two, 10, to, 'second', 'open')],
      lines: [`${from} + ${10 - from} = 10`, asks],
      words: ['rest'],
    },
    steps,
  };
}

/** From a number down to a smaller one. */
export function empty(from: number, to: number, asks: string, whole: string, counted: boolean): Draft {
  const two = from > 10;
  const away = from - to;
  const base = [...frames(two), ...dots(two, 0, from, 'first')];
  // Ten or more at once is the whole first frame. Otherwise back to the ten first.
  const first = away > 10 ? 10 : two && to < 10 && away < 10 ? from - 10 : away;
  const places = (start: number, count: number, look: Look): Mark[] => dots(two, start, start + count, 'first', look);
  const tens = away >= 10;
  if (first === away) {
    const at = tens ? 0 : to;
    return {
      help: { marks: [...base, ...places(at, away, 'marked')], lines: [asks], words: [] },
      steps: [{ marks: base, line: String(from) }, { marks: places(at, away, 'gone'), line: whole }],
    };
  }
  const now = from - first;
  const rest = away - first;
  const at = tens ? 0 : 10;
  const then = tens ? from - rest : 10 - rest;
  return {
    help: {
      marks: [...base, ...places(at, first, 'gone'), ...places(then, rest, 'marked')],
      lines: [`${from} − ${first} = ${now}`, asks],
      words: ['takeRest'],
    },
    steps: [
      { marks: base, line: String(from) },
      { marks: places(at, first, 'gone'), line: `${from} − ${first} = ${now}` },
      { marks: places(then, rest, 'gone'), line: `${now} − ${rest} = ${to}` },
      ...(counted ? [{ marks: [], line: `${first} + ${rest} = ${away}` }] : []),
      { marks: [], line: whole },
    ],
  };
}
