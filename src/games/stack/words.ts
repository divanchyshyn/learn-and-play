import type { Stack } from './drawing';
import { layersOf } from './rules';
import type { Side, Size, Task } from './rules';

/** Heights row by row from the back, for those who cannot see the picture: `2, 1, 0. 1, 1, 0. 0, 0, 0`. */
const rows = ({ wide, heights }: Stack): string =>
  Array.from({ length: heights.length / wide }, (_, z) => heights.slice(z * wide, (z + 1) * wide).join(', ')).join('. ');

const nb = {
  question: (task: Task): string => {
    switch (task.kind) {
      case 'build': return 'Bygg det som er på tegningen.';
      case 'cubes': return 'Hvor mange containere? Ingen av dem henger i lufta.';
      case 'views': return task.given.length > 1 ? 'Alle tegningene skal stemme.' : { front: 'Bygg slik at det ser slik ut forfra.', right: 'Bygg slik at det ser slik ut fra høyre.', above: 'Bygg slik at det ser slik ut ovenfra.' }[task.given[0]!];
      case 'volume': return 'Hvor mange containere er det plass til i alt?';
    }
  },
  solved: (task: Task, answer: number | null): string => {
    switch (task.kind) {
      case 'build': return 'Det er helt likt.';
      case 'cubes': return `Alle kom med. Det er ${answer}.`;
      case 'views': return 'Det stemmer.';
      case 'volume': return `Det er fullt. Det er plass til ${answer}.`;
    }
  },
  side: { front: 'Forfra', right: 'Fra høyre', above: 'Ovenfra' } satisfies Record<Side, string>,
  /** Painted on the ground, and beside the keys. */
  ground: { front: 'FORAN', right: 'HØYRE' },
  square: (number: number, height: number): string => `Rute ${number}, høyde ${height}`,
  squares: 'Rutene',
  take: 'Ta av',
  turn: 'Snu',
  above: 'Se ovenfra',
  larger: 'Større tegning',
  ready: 'Klar',
  counter: 'Tallet',
  tens: 'Tiere',
  ones: 'Enere',
  more: 'Opp',
  less: 'Ned',
  drawing: (stack: Stack): string => `Tegning. Høydene bakfra: ${rows(stack)}.`,
  sideDrawing: (side: Side, seen: readonly number[]): string => `${nb.side[side]}: ${seen.join(', ')}.`,
  scene: (stack: Stack): string => `Containere på kaia. Høydene bakfra: ${rows(stack)}.`,
  hold: ({ long, wide, high }: Size): string => `Et lasterom. ${long} containere bortover, ${wide} innover og ${high} oppover.`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, oppgave ${at} av ${of}`,
  layerNames: (count: number): string[] => (count === 1 ? ['ett lag'] : count === 2 ? ['nederst', 'øverst'] : ['nederst', 'i midten', 'øverst']),
  lowest: (whole: boolean): string => (whole ? 'Det nederste laget' : 'Det nederste laget. Én mangler.'),
  thenUp: 'Så oppå',
  addLayers: 'Tell lag for lag.',
  layersAre: (stack: Stack): string => `Lagene har ${layersOf(stack).join(' og ')}.`,
  heightsFrom: (side: Side): string => ({ front: 'Så høyt er det forfra', right: 'Så høyt er det fra høyre', above: 'Her står det noe' })[side],
  couldStand: 'Slik kan det stå',
  oneLayer: (wide: number, long: number): string => `Ett lag: ${wide} rader med ${long}`,
  layers: (high: number, each: number): string => (high === 1 ? 'Det er ett lag.' : `${high} lag med ${each}.`),
  /** Signs as words, for the voice. */
  spoken: (line: string): string => line.replaceAll('×', 'ganger').replaceAll('+', 'pluss').replaceAll('=', 'er'),
};

const en: typeof nb = {
  question: (task) => {
    switch (task.kind) {
      case 'build': return 'Build what is in the drawing.';
      case 'cubes': return 'How many containers? None of them hangs in the air.';
      case 'views': return task.given.length > 1 ? 'Match all the drawings.' : { front: 'Build so that it looks like this from the front.', right: 'Build so that it looks like this from the right.', above: 'Build so that it looks like this from above.' }[task.given[0]!];
      case 'volume': return 'How many containers is there room for in all?';
    }
  },
  solved: (task, answer) => {
    switch (task.kind) {
      case 'build': return 'It is exactly the same.';
      case 'cubes': return `All of them came along. There are ${answer}.`;
      case 'views': return 'That is right.';
      case 'volume': return `It is full. There is room for ${answer}.`;
    }
  },
  side: { front: 'Front', right: 'Right side', above: 'From above' },
  ground: { front: 'FRONT', right: 'RIGHT' },
  square: (number, height) => `Square ${number}, height ${height}`,
  squares: 'The squares',
  take: 'Take off',
  turn: 'Turn',
  above: 'See it from above',
  larger: 'Larger drawing',
  ready: 'Done',
  counter: 'The number',
  tens: 'Tens',
  ones: 'Ones',
  more: 'Up',
  less: 'Down',
  drawing: (stack) => `Drawing. The heights from the back: ${rows(stack)}.`,
  sideDrawing: (side, seen) => `${en.side[side]}: ${seen.join(', ')}.`,
  scene: (stack) => `Containers on the quay. The heights from the back: ${rows(stack)}.`,
  hold: ({ long, wide, high }) => `A hold. ${long} containers along, ${wide} across and ${high} up.`,
  level: (level, at, of) => `Level ${level}, task ${at} of ${of}`,
  layerNames: (count) => (count === 1 ? ['one layer'] : count === 2 ? ['lowest', 'top'] : ['lowest', 'middle', 'top']),
  lowest: (whole) => (whole ? 'The lowest layer' : 'The lowest layer. One is missing.'),
  thenUp: 'Then on top',
  addLayers: 'Count layer by layer.',
  layersAre: (stack) => `The layers have ${layersOf(stack).join(' and ')}.`,
  heightsFrom: (side) => ({ front: 'How high it is from the front', right: 'How high it is from the right', above: 'Something stands here' })[side],
  couldStand: 'It can stand like this',
  oneLayer: (wide, long) => `One layer: ${wide} rows of ${long}`,
  layers: (high, each) => (high === 1 ? 'There is one layer.' : `${high} layers of ${each}.`),
  spoken: (line) => line.replaceAll('×', 'times').replaceAll('+', 'plus').replaceAll('=', 'is'),
};

export const WORDS = { nb, en };
export type Said = typeof nb;
