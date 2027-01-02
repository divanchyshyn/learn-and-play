import { listed } from '../../language';
import { cameBy } from './rules';
import type { Leg, Spot, Task, Way, Wreck } from './rules';

/** A square as it is called on the chart: C4. */
export const squareName = ({ x, y }: Spot): string => `${letter(x)}${y + 1}`;
export const letter = (column: number): string => String.fromCharCode(65 + column);
export const pointName = ({ x, y }: Spot): string => `(${x}, ${y})`;

const nameIn = ({ kind }: Task, spot: Spot): string => (kind === 'axes' ? pointName(spot) : squareName(spot));
/** The brackets are not read. */
const spoken = (line: string): string => line.replace(/\((\d+), (\d+)\)/g, '$1, $2');
/** Counts aloud: `1, 2, 3`. */
const counted = (count: number): string => Array.from({ length: count }, (_, i) => i + 1).join(', ');

const WAYS = {
  nb: { east: 'øst', west: 'vest', north: 'nord', south: 'sør' },
  en: { east: 'east', west: 'west', north: 'north', south: 'south' },
} satisfies Record<string, Record<Way, string>>;
const legIn = (ways: Readonly<Record<Way, string>>) => ({ way, count }: Leg): string => `${count} ${ways[way]}`;
const wayNb = legIn(WAYS.nb);
const wayEn = legIn(WAYS.en);

const nb = {
  spoken,
  compass: { north: 'N', east: 'Ø', south: 'S', west: 'V' } as Readonly<Record<Way, string>>,
  task: (task: Task): string => {
    const { kind, target, legs, back } = task;
    if (kind === 'distance') return 'Hvor er vraket? Bøyene sier hvor mange ruter unna det er. Ikke på skrå.';
    if (kind !== 'steps') return `Senk sonaren i ${nameIn(task, target)}.`;
    return back ? `Vi seilte ${cameBy(legs).map(wayNb).join(', så ')}. Vraket er der vi startet.` : `Fra båten: ${legs.map(wayNb).join(', så ')}.`;
  },
  help: (task: Task, swapped: Spot | null): string => {
    const { kind, target, legs } = task;
    const chosen = swapped ? `Du valgte ${nameIn(task, swapped)}. ` : '';
    switch (kind) {
      case 'grid': return `${chosen}Her er ${letter(target.x)}. Finn ${target.y + 1}.`;
      case 'axes': return `${chosen}Først ${target.x} bortover. Så ${target.y} oppover.`;
      case 'steps': return legs.length > 1 ? `Her er ${wayNb(legs[0]!)}. Hva kommer så?` : `${WAYS.nb[legs[0]!.way].replace(/^./, (first) => first.toUpperCase())} er denne veien. Tell rutene.`;
      case 'distance': return 'Den første bøya passer med disse rutene. Hva sier den neste?';
    }
  },
  show: ({ kind, target, legs }: Task): string => {
    switch (kind) {
      case 'grid': return `${letter(target.x)} bortover og ${target.y + 1} oppover.`;
      case 'axes': return `${target.x} bortover, så ${target.y} oppover.`;
      case 'steps': return legs.map(({ way, count }) => `${counted(count)} ${WAYS.nb[way]}.`).join(' ');
      case 'distance': return 'Bare én rute passer med alle bøyene.';
    }
  },
  found: (wreck: Wreck): string => `Vi fant ${{ boat: 'en fiskebåt', anchor: 'et anker', plane: 'et fly', cannon: 'en kanon', containers: 'to containere', car: 'en bil' }[wreck]}.`,
  /** The chart for those who cannot see it. Where the wreck is, is never said. */
  chart: ({ size, kind, boat, pings }: Task): string => [
    `Et sjøkart med ${size} ganger ${size} ruter.`,
    kind === 'steps' && `Båten er i kolonne ${Math.floor(boat.x) + 1}, rad ${Math.floor(boat.y) + 1}.`,
    ...pings.map(({ at, away }) => `En bøye i kolonne ${at.x + 1}, rad ${at.y + 1} sier ${away}.`),
  ].filter(Boolean).join(' '),
  /** Where the marker is. It counts, and does not say the name of the square. */
  marker: ({ kind }: Task, { x, y }: Spot): string => (kind === 'axes' ? `${x} bortover, ${y} oppover` : `Kolonne ${x + 1}, rad ${y + 1}`),
  move: 'Flytt merket',
  ways: { north: 'Nord', south: 'Sør', east: 'Øst', west: 'Vest' } as Readonly<Record<Way, string>>,
  lower: 'Senk',
  lowerSonar: 'Senk sonaren',
  finds: (wrecks: readonly Wreck[]): string => (wrecks.length === 0 ? '' : `På kartet: ${listed('nb', wrecks.map((wreck) => ({ boat: 'fiskebåt', anchor: 'anker', plane: 'fly', cannon: 'kanon', containers: 'containere', car: 'bil' })[wreck]))}.`),
  level: (level: number, at: number, of: number): string => `Nivå ${level}, vrak ${at} av ${of}`,
};

const en: typeof nb = {
  spoken,
  compass: { north: 'N', east: 'E', south: 'S', west: 'W' },
  task: (task) => {
    const { kind, target, legs, back } = task;
    if (kind === 'distance') return 'Where is the wreck? The buoys say how many squares away it is. Not diagonally.';
    if (kind !== 'steps') return `Lower the sonar at ${nameIn(task, target)}.`;
    return back ? `We sailed ${cameBy(legs).map(wayEn).join(', then ')}. The wreck is where we started.` : `From the boat: ${legs.map(wayEn).join(', then ')}.`;
  },
  help: (task, swapped) => {
    const { kind, target, legs } = task;
    const chosen = swapped ? `You chose ${nameIn(task, swapped)}. ` : '';
    switch (kind) {
      case 'grid': return `${chosen}Here is ${letter(target.x)}. Find ${target.y + 1}.`;
      case 'axes': return `${chosen}First ${target.x} along. Then ${target.y} up.`;
      case 'steps': return legs.length > 1 ? `Here is ${wayEn(legs[0]!)}. What comes next?` : `${WAYS.en[legs[0]!.way].replace(/^./, (first) => first.toUpperCase())} is this way. Count the squares.`;
      case 'distance': return 'The first buoy fits these squares. What does the next one say?';
    }
  },
  show: ({ kind, target, legs }) => {
    switch (kind) {
      case 'grid': return `${letter(target.x)} along and ${target.y + 1} up.`;
      case 'axes': return `${target.x} along, then ${target.y} up.`;
      case 'steps': return legs.map(({ way, count }) => `${counted(count)} ${WAYS.en[way]}.`).join(' ');
      case 'distance': return 'Only one square fits all the buoys.';
    }
  },
  found: (wreck) => `We found ${{ boat: 'a fishing boat', anchor: 'an anchor', plane: 'a plane', cannon: 'a cannon', containers: 'two containers', car: 'a car' }[wreck]}.`,
  chart: ({ size, kind, boat, pings }) => [
    `A sea chart with ${size} by ${size} squares.`,
    kind === 'steps' && `The boat is in column ${Math.floor(boat.x) + 1}, row ${Math.floor(boat.y) + 1}.`,
    ...pings.map(({ at, away }) => `A buoy in column ${at.x + 1}, row ${at.y + 1} says ${away}.`),
  ].filter(Boolean).join(' '),
  marker: ({ kind }, { x, y }) => (kind === 'axes' ? `${x} along, ${y} up` : `Column ${x + 1}, row ${y + 1}`),
  move: 'Move the marker',
  ways: { north: 'North', south: 'South', east: 'East', west: 'West' },
  lower: 'Lower',
  lowerSonar: 'Lower the sonar',
  finds: (wrecks) => (wrecks.length === 0 ? '' : `On the chart: ${listed('en', wrecks.map((wreck) => ({ boat: 'fishing boat', anchor: 'anchor', plane: 'plane', cannon: 'cannon', containers: 'containers', car: 'car' })[wreck]))}.`),
  level: (level, at, of) => `Level ${level}, wreck ${at} of ${of}`,
};

export const WORDS = { nb, en };
