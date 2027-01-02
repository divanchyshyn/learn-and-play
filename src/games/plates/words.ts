import { cellAt, quartersIn } from './flat';
import type { Cover } from './flat';
import type { PieceId, Way } from './pieces';
import type { Share, Task, TaskOf } from './rules';
import { isSquareCorner, sharesOf, sidesOf } from './sorting';
import type { Rule, Sorted } from './sorting';

/** Row by row from above, for those who cannot see the picture: how much of each square there is, in quarters of 1. */
const rows = (cover: Cover): string =>
  Array.from({ length: cover.high }, (_, i) => Array.from({ length: cover.wide }, (_unused, x) => ['0', '¼', '½', '¾', '1'][quartersIn(cellAt(cover, x, cover.high - 1 - i))]).join(' ')).join(', ');
const SIGNS: Readonly<Record<string, string>> = { '1/2': '½', '1/3': '⅓', '1/4': '¼', '3/4': '¾' };
const signOf = ({ take, of }: Share): string => SIGNS[`${take}/${of}`]!;
const shareOf = ({ take, of }: Share): string => `${take}/${of}`;
const whole = (numbers: readonly number[], times: number): string => numbers.map((n) => Math.round(n * times)).join(', ');
const allSquare = (plate: Sorted): boolean => plate.corners.length > 0 && plate.corners.every((_, i) => isSquareCorner(plate.corners, i));

const nbShares: Readonly<Record<string, string>> = { '1/2': 'halvparten', '1/3': 'en tredel', '1/4': 'en firedel', '3/4': 'tre firedeler' };
const enShares: Readonly<Record<string, string>> = { '1/2': 'one half', '1/3': 'one third', '1/4': 'one quarter', '3/4': 'three quarters' };
const capital = (words: string): string => words[0]!.toUpperCase() + words.slice(1);

const nb = {
  question: (task: Task): string => {
    switch (task.kind) {
      case 'sort': return ({
        round: 'Legg alle uten hjørner i kassa.', three: 'Legg alle trekantene i kassa.', square: 'Legg alle kvadratene i kassa.',
        rectangle: 'Legg alle rektanglene i kassa.', four: 'Legg alle med fire hjørner i kassa.', five: 'Legg alle med fem hjørner i kassa.',
        six: 'Legg alle med seks hjørner i kassa.', eight: 'Legg alle med åtte hjørner i kassa.',
        'equal-three': 'Legg alle trekantene med tre like lange sider i kassa.', 'square-three': 'Legg alle trekantene med et rett hjørne i kassa.',
        'square-corners': 'Legg alle med bare rette hjørner i kassa.', 'equal-four': 'Legg alle med fire like lange sider i kassa.',
        halves: 'Legg alle som er delt i to like deler, i kassa.', quarters: 'Legg alle som er delt i fire like deler, i kassa.',
      } satisfies Record<Rule, string>)[task.rule];
      case 'compose': return 'Fyll hullet med plater.';
      case 'mirror': return 'Bygg den andre halvdelen, som i et speil.';
      case 'parts': return `Mal ${task.written ? signOf(task.share) : nbShares[shareOf(task.share)]} av hver plate.`;
      case 'squares': return 'Hvor mange ruter er det plass til i hullet?';
      case 'make': return task.high === null ? `Lag en plate med ${task.count} ruter.` : `Lag en plate med ${task.count} ruter. Den skal være ${task.high} høy.`;
    }
  },
  solved: (task: Task, count: number): string => {
    switch (task.kind) {
      case 'sort': return 'Alle er i kassa.';
      case 'compose': return 'Hullet er tett.';
      case 'mirror': return 'De to sidene er like.';
      case 'parts': return `${task.written ? signOf(task.share) : capital(nbShares[shareOf(task.share)]!)} av hver plate er malt.`;
      case 'squares': return `Hullet er tett. Det er ${count} ruter.`;
      case 'make': return `Platen har ${count} ruter.`;
    }
  },
  /** What the scene shows after a miss, for the voice and for a screen reader. */
  help: (task: Task): string => {
    switch (task.kind) {
      case 'sort': return task.rule === 'halves' || task.rule === 'quarters' ? 'Hver del er merket.' : task.rule === 'equal-four' || task.rule === 'equal-three' ? 'Sider som er like lange, har like mange streker.' : 'Hjørnene er merket.';
      case 'compose': return 'Platen som ligger i hullet, er riktig.';
      case 'mirror': return 'Pilene er like lange på begge sider av streken.';
      case 'parts': return `Platene er delt i ${['', '', 'to', 'tre', 'fire'][task.share.of]} like store deler.`;
      case 'squares': return 'Her er en rad.';
      case 'make': return task.high === null ? 'Her er en rad.' : 'Her er starten.';
    }
  },
  shown: (task: Task, count: number): string => {
    switch (task.kind) {
      case 'sort': return 'Disse skal i kassa.';
      case 'compose': return 'Disse platene passer.';
      case 'mirror': return 'Rad for rad, like langt fra streken.';
      case 'parts': return `Så mye er ${nbShares[shareOf(task.share)]}.`;
      case 'squares': return `Rad for rad. Det er ${count} ruter.`;
      case 'make': return `Rad for rad til ${count}.`;
    }
  },
  sorted: (number: number, plate: Sorted): string => (plate.pieces
    ? `Plate ${number}. Delt i ${plate.pieces.length}. Så store er delene: ${whole(sharesOf(plate), 100)}.`
    : plate.corners.length < 3 ? `Plate ${number}. ${plate.corners.length === 0 ? 'Ingen hjørner.' : `${plate.corners.length} hjørner og en rund side.`}`
    : `Plate ${number}. ${plate.corners.length} hjørner${allSquare(plate) ? ', alle rette' : ''}. Så lange er sidene: ${whole(sidesOf(plate), 10)}.`),
  piece: (number: number, id: PieceId, { turn, flip }: Way, where: 'rack' | 'held' | 'hole'): string => `Plate ${number}, ${({
    square: 'kvadrat', 'big-square': 'stort kvadrat', bar: 'rektangel', 'long-bar': 'langt rektangel', corner: 'trekant', 'big-corner': 'stor trekant',
    roof: 'bred trekant', slant: 'skrå firkant', ramp: 'firkant med en skrå side', boat: 'firkant med to skrå sider',
  } satisfies Record<PieceId, string>)[id]}, snudd ${turn}${flip ? ' og vendt' : ''}${{ rack: '', held: ', valgt', hole: ', i hullet' }[where]}`,
  part: (plate: number, part: number): string => `Plate ${plate}, del ${part}`,
  cell: (row: number, column: number): string => `Rad ${row}, kolonne ${column}`,
  size: (long: number, high: number): string => `${long} lang og ${high} høy`,
  turn: 'Snu',
  flip: 'Vend',
  ready: 'Klar',
  tools: 'Plater å bygge med',
  tool: { square: 'Kvadrat', corner: 'Trekant' },
  counter: 'Tallet',
  tens: 'Tiere',
  ones: 'Enere',
  more: 'Opp',
  less: 'Ned',
  scene: (task: Task): string => {
    switch (task.kind) {
      case 'sort': return 'Stålplater på en tavle, og en kasse foran.';
      case 'compose': return `Et hull i skroget. Rad for rad ovenfra: ${rows(task.hole)}.`;
      case 'mirror': return `Plater på skroget ved en ${task.upright ? 'loddrett' : 'vannrett'} strek. Rad for rad ovenfra: ${rows(task.given)}.`;
      case 'parts': return `${task.plates.length} plater, delt i ${partsIn(task)} like store deler.`;
      case 'squares': return `Et hull i skroget. Ruter i hver rad, ovenfra: ${lengths(task.hole)}.`;
      case 'make': return 'En tavle med ruter.';
    }
  },
  level: (level: number, at: number, of: number): string => `Nivå ${level}, oppgave ${at} av ${of}`,
  spoken: (line: string): string => line.replaceAll('½', 'halvparten').replaceAll('⅓', 'en tredel').replaceAll('¼', 'en firedel').replaceAll('¾', 'tre firedeler'),
};

const partsIn = ({ plates }: TaskOf<'parts'>): string => plates.map(({ parts }) => parts.length).join(', ');
const lengths = (hole: Cover): string => Array.from({ length: hole.high }, (_, i) => hole.cells.slice((hole.high - 1 - i) * hole.wide, (hole.high - i) * hole.wide).filter(Boolean).length).join(', ');

const en: typeof nb = {
  question: (task) => {
    switch (task.kind) {
      case 'sort': return ({
        round: 'Put all without corners in the crate.', three: 'Put all the triangles in the crate.', square: 'Put all the squares in the crate.',
        rectangle: 'Put all the rectangles in the crate.', four: 'Put all with four corners in the crate.', five: 'Put all with five corners in the crate.',
        six: 'Put all with six corners in the crate.', eight: 'Put all with eight corners in the crate.',
        'equal-three': 'Put all triangles with three sides of the same length in the crate.', 'square-three': 'Put all triangles with a square corner in the crate.',
        'square-corners': 'Put all with only square corners in the crate.', 'equal-four': 'Put all with four sides of the same length in the crate.',
        halves: 'Put all that are cut in two equal parts in the crate.', quarters: 'Put all that are cut in four equal parts in the crate.',
      } satisfies Record<Rule, string>)[task.rule];
      case 'compose': return 'Fill the hole with plates.';
      case 'mirror': return 'Build the other half, as in a mirror.';
      case 'parts': return `Paint ${task.written ? signOf(task.share) : enShares[shareOf(task.share)]} of each plate.`;
      case 'squares': return 'How many squares is there room for in the hole?';
      case 'make': return task.high === null ? `Make a plate of ${task.count} squares.` : `Make a plate of ${task.count} squares. Make it ${task.high} high.`;
    }
  },
  solved: (task, count) => {
    switch (task.kind) {
      case 'sort': return 'All of them are in the crate.';
      case 'compose': return 'The hole is closed.';
      case 'mirror': return 'The two sides are the same.';
      case 'parts': return `${task.written ? signOf(task.share) : capital(enShares[shareOf(task.share)]!)} of each plate is painted.`;
      case 'squares': return `The hole is closed. There are ${count} squares.`;
      case 'make': return `The plate has ${count} squares.`;
    }
  },
  help: (task) => {
    switch (task.kind) {
      case 'sort': return task.rule === 'halves' || task.rule === 'quarters' ? 'Each part is marked.' : task.rule === 'equal-four' || task.rule === 'equal-three' ? 'Sides of the same length have the same number of lines.' : 'The corners are marked.';
      case 'compose': return 'The plate that is in the hole is right.';
      case 'mirror': return 'The arrows are equally long on both sides of the line.';
      case 'parts': return `The plates are cut in ${['', '', 'two', 'three', 'four'][task.share.of]} parts of the same size.`;
      case 'squares': return 'Here is one row.';
      case 'make': return task.high === null ? 'Here is one row.' : 'Here is the start.';
    }
  },
  shown: (task, count) => {
    switch (task.kind) {
      case 'sort': return 'These go in the crate.';
      case 'compose': return 'These plates fit.';
      case 'mirror': return 'Row by row, equally far from the line.';
      case 'parts': return `This much is ${enShares[shareOf(task.share)]}.`;
      case 'squares': return `Row by row. There are ${count} squares.`;
      case 'make': return `Row by row up to ${count}.`;
    }
  },
  sorted: (number, plate) => (plate.pieces
    ? `Plate ${number}. Cut in ${plate.pieces.length}. Sizes of the parts: ${whole(sharesOf(plate), 100)}.`
    : plate.corners.length < 3 ? `Plate ${number}. ${plate.corners.length === 0 ? 'No corners.' : `${plate.corners.length} corners and a round side.`}`
    : `Plate ${number}. ${plate.corners.length} corners${allSquare(plate) ? ', all square' : ''}. Lengths of the sides: ${whole(sidesOf(plate), 10)}.`),
  piece: (number, id, { turn, flip }, where) => `Plate ${number}, ${({
    square: 'square', 'big-square': 'large square', bar: 'rectangle', 'long-bar': 'long rectangle', corner: 'triangle', 'big-corner': 'large triangle',
    roof: 'wide triangle', slant: 'slanted plate', ramp: 'plate with one slanted side', boat: 'plate with two slanted sides',
  } satisfies Record<PieceId, string>)[id]}, turned ${turn}${flip ? ' and flipped' : ''}${{ rack: '', held: ', chosen', hole: ', in the hole' }[where]}`,
  part: (plate, part) => `Plate ${plate}, part ${part}`,
  cell: (row, column) => `Row ${row}, column ${column}`,
  size: (long, high) => `${long} long and ${high} high`,
  turn: 'Turn',
  flip: 'Flip',
  ready: 'Done',
  tools: 'Plates to build with',
  tool: { square: 'Square', corner: 'Triangle' },
  counter: 'The number',
  tens: 'Tens',
  ones: 'Ones',
  more: 'Up',
  less: 'Down',
  scene: (task) => {
    switch (task.kind) {
      case 'sort': return 'Steel plates on a board, and a crate in front.';
      case 'compose': return `A hole in the hull. Row by row from above: ${rows(task.hole)}.`;
      case 'mirror': return `Plates on the hull beside ${task.upright ? 'an upright' : 'a level'} line. Row by row from above: ${rows(task.given)}.`;
      case 'parts': return `${task.plates.length} plates, cut in ${partsIn(task)} parts of the same size.`;
      case 'squares': return `A hole in the hull. Squares in each row, from above: ${lengths(task.hole)}.`;
      case 'make': return 'A board with squares.';
    }
  },
  level: (level, at, of) => `Level ${level}, task ${at} of ${of}`,
  spoken: (line) => line.replaceAll('½', 'one half').replaceAll('⅓', 'one third').replaceAll('¼', 'one quarter').replaceAll('¾', 'three quarters'),
};

export const WORDS = { nb, en };
export type Said = typeof nb;
