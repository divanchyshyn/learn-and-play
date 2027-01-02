import type { Practice, Rng } from '../../maths';

/** So many wrecks lie on one chart. What is found stays on it until the next level. */
export const WRECKS_PER_LEVEL = 4;

export const WRECKS = ['boat', 'anchor', 'plane', 'cannon', 'containers', 'car'] as const;
export type Wreck = (typeof WRECKS)[number];

/** Seconds it takes the quickest who thinks to find the place. A wrong answer that is quicker is a click. */
export const READING: Readonly<Record<Kind, number>> = { grid: 2.5, steps: 3, distance: 4, axes: 2.5 };

/** Columns count to the east and rows to the north, from 0. */
export interface Spot {
  x: number;
  y: number;
}

export type Way = 'east' | 'west' | 'north' | 'south';
export interface Leg {
  way: Way;
  count: number;
}
/** A buoy that hears the wreck so many squares away, along the grid and never across. */
export interface Ping {
  at: Spot;
  away: number;
}

export type Kind = 'grid' | 'steps' | 'distance' | 'axes';

export interface Task {
  practice: Practice;
  kind: Kind;
  /** The chart has so many squares each way. */
  size: number;
  /** A square, or for `axes` a place where two lines cross. */
  target: Spot;
  wreck: Wreck;
  /** Where the boat is when the task begins, as a place on the chart: the middle of the lowest square to the west is 0.5, 0.5. */
  boat: Spot;
  /** `steps`: the way from the boat to the wreck. */
  legs: readonly Leg[];
  /** `steps`: the question tells the way the boat came, and not the way to go. */
  back: boolean;
  /** `distance`: the first is always small. */
  pings: readonly Ping[];
}

const STEP: Readonly<Record<Way, Spot>> = { east: { x: 1, y: 0 }, west: { x: -1, y: 0 }, north: { x: 0, y: 1 }, south: { x: 0, y: -1 } };
const OPPOSITE: Readonly<Record<Way, Way>> = { east: 'west', west: 'east', north: 'south', south: 'north' };

export const same = (a: Spot, b: Spot): boolean => a.x === b.x && a.y === b.y;
export const walk = ({ x, y }: Spot, { way, count }: Leg): Spot => ({ x: x + STEP[way].x * count, y: y + STEP[way].y * count });
/** Squares from one to the other, along the grid. */
export const away = (a: Spot, b: Spot): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** The way the boat came, when it goes `legs` home again. */
export const cameBy = (legs: readonly Leg[]): Leg[] => legs.map(({ way, count }) => ({ way: OPPOSITE[way], count })).reverse();

/** The last column and the last row that can be chosen. */
export const lastOf = ({ kind, size }: Pick<Task, 'kind' | 'size'>): number => (kind === 'axes' ? size : size - 1);
/** Where a spot is on the chart: in the middle of its square, or on the crossing itself. */
export const placeOf = (kind: Kind, { x, y }: Spot): Spot => (kind === 'axes' ? { x, y } : { x: x + 0.5, y: y + 0.5 });
/** The spot that a place on the chart belongs to. Null when it is outside. */
export function spotAt(task: Pick<Task, 'kind' | 'size'>, { x, y }: Spot): Spot | null {
  const last = lastOf(task);
  const [column, row] = task.kind === 'axes' ? [Math.round(x), Math.round(y)] : [Math.floor(x), Math.floor(y)];
  return column >= 0 && row >= 0 && column <= last && row <= last ? { x: column + 0, y: row + 0 } : null;
}
export function everySpot(task: Pick<Task, 'kind' | 'size'>): Spot[] {
  const last = lastOf(task);
  return Array.from({ length: (last + 1) ** 2 }, (_, i) => ({ x: i % (last + 1), y: Math.floor(i / (last + 1)) }));
}

/** From 5 × 5 to 8 × 8. */
export const sizeOf = (level: number): number => Math.min(8, 5 + Math.floor((level - 1) / 2));

export const isFound = ({ target }: Task, given: Spot): boolean => same(target, given);
/** True when letter and number, or x and y, were swapped. */
export const isSwapped = ({ kind, target }: Task, given: Spot): boolean =>
  (kind === 'grid' || kind === 'axes') && target.x !== target.y && given.x === target.y && given.y === target.x;

/** The squares where all of these buoys can hear the wreck. */
export const fits = (size: number, pings: readonly Ping[]): Spot[] =>
  everySpot({ kind: 'distance', size }).filter((spot) => pings.every((ping) => away(ping.at, spot) === ping.away));

/** After so many draws something may lie where something lies already, as when four wrecks should lie in the same corner. */
const PATIENCE = 2000;

/** Draws until something is good. The tests show that it always is, long before the end. */
function until<T>(what: string, draw: (patient: boolean) => T | null): T {
  for (let i = 0; i < 10 * PATIENCE; i += 1) {
    const drawn = draw(i < PATIENCE);
    if (drawn !== null) return drawn;
  }
  throw new Error(`Nothing fits on this chart: ${what}`);
}

const GRID: Readonly<Record<string, (x: number, y: number, last: number) => boolean>> = {
  corner: (x, y, last) => x % last === 0 && y % last === 0,
  'first-column': (x, y) => x === 0 && y > 0,
  'first-row': (x, y) => y === 0 && x > 0,
  near: (x, y) => x > 0 && y > 0 && x < 3 && y < 3,
  'last-column': (x, y, last) => x === last && y > 0 && y < last,
  'last-row': (x, y, last) => y === last && x > 0 && x < last,
  same: (x, y, last) => x === y && x > 0 && x < last,
  // East of the diagonal, and north of it: there letter and number are easily swapped.
  'one-east': (x, y) => y > 0 && x === y + 1,
  'one-north': (x, y) => x > 0 && y === x + 1,
  east: (x, y) => y > 0 && x >= y + 2,
  north: (x, y) => x > 0 && y >= x + 2,
  'late-letter': (x, y) => x >= 3 && y > 0 && y < 3,
  'high-number': (x, y) => y >= 3 && x > 0 && x < 3,
  'apart-east': (x, y) => x >= y + 3,
  'apart-north': (x, y) => y >= x + 3,
  middle: (x, y, last) => x > 0 && y > 0 && x < last && y < last,
  far: (x, y, last) => x >= last - 1 && y >= last - 1,
  apart: (x, y) => Math.abs(x - y) >= 3,
};
const AXES: typeof GRID = {
  same: (x, y) => x === y && x > 0,
  small: (x, y) => x > 0 && y > 0 && x < 4 && y < 4 && x !== y,
  'on-x': (x, y) => x > 0 && y === 0,
  'on-y': (x, y) => x === 0 && y > 0,
  middle: (x, y, last) => x > 1 && y > 1 && x < last && y < last && x !== y,
  'x-larger': (x, y) => y > 0 && x >= y + 3,
  'y-larger': (x, y) => x > 0 && y >= x + 3,
  large: (x, y, last) => x >= last - 2 && y >= last - 2 && x !== y,
};

const ACROSS = ['east', 'west'] as const;
const UP = ['north', 'south'] as const;

function legsFor(fact: string, size: number, rng: Rng): Leg[] {
  const leg = (way: Way, least: number, most: number): Leg => ({ way, count: rng.int(least, most) });
  if (fact in STEP) return [leg(fact as Way, 2, size - 1)];
  const pair = (one: Way, other: Way): Leg[] => until(fact, () => {
    const legs = [leg(one, 1, size - 2), leg(other, 1, size - 2)];
    return legs[0]!.count === legs[1]!.count ? null : legs;
  });
  if (fact === 'three-legs') {
    return until(fact, () => {
      const [one, other] = rng.shuffle([rng.pick(ACROSS), rng.pick(UP)]) as [Way, Way];
      const legs = [leg(one, 2, size - 2), leg(other, 1, size - 2), leg(rng.chance(0.5) ? one : OPPOSITE[one], 1, 3)];
      return legs[2]!.way !== one && legs[2]!.count >= legs[0]!.count ? null : legs;
    });
  }
  if (fact === 'way-back') return pair(...rng.shuffle([rng.pick(ACROSS), rng.pick(UP)]) as [Way, Way]);
  const [up, across] = fact.split('-') as [Way, Way];
  return pair(...rng.shuffle([up, across]) as [Way, Way]);
}

/** Squares from here to the edge of the chart. */
const ahead = ({ x, y }: Spot, way: Way, size: number): number => ({ east: size - 1 - x, west: x, north: size - 1 - y, south: y })[way];

/** A start from which the whole way is on the chart. Null when there is none. */
function startFor(legs: readonly Leg[], size: number, rng: Rng): Spot | null {
  let at: Spot = { x: 0, y: 0 };
  let [west, east, south, north] = [0, 0, 0, 0];
  for (const leg of legs) {
    at = walk(at, leg);
    [west, east, south, north] = [Math.min(west, at.x), Math.max(east, at.x), Math.min(south, at.y), Math.max(north, at.y)];
  }
  return east - west < size && north - south < size ? { x: rng.int(-west, size - 1 - east), y: rng.int(-south, size - 1 - north) } : null;
}

/** How far the buoys are, and how many. The first is counted on the chart, so it is never more than 3. */
const PINGS: Readonly<Record<string, { count: number; least: number; most: (size: number) => number }>> = {
  'one-row': { count: 2, least: 1, most: () => 3 },
  'one-column': { count: 2, least: 1, most: () => 3 },
  'two-near': { count: 2, least: 1, most: () => 4 },
  'one-far': { count: 2, least: 4, most: (size) => size + 1 },
  'three-near': { count: 3, least: 2, most: () => 4 },
  'three-far': { count: 3, least: 4, most: (size) => size + 1 },
};
/** So many squares are lit at least when the help lights some of them. */
export const FEWEST_FITS = 4;

function pingsFor(fact: string, size: number, target: Spot, free: (at: Spot) => boolean, rng: Rng): Ping[] | null {
  const { count, least, most } = PINGS[fact]!;
  const buoys = everySpot({ kind: 'distance', size })
    .filter((at) => !same(at, target) && free(at) && (fact !== 'one-row' || at.y === target.y) && (fact !== 'one-column' || at.x === target.x))
    .map((at): Ping => ({ at, away: away(at, target) }));
  const near = buoys.filter((ping) => ping.away <= 3);
  if (near.length === 0) return null;
  const first = rng.pick(near);
  const pings = [first, ...rng.shuffle(buoys.filter((ping) => ping !== first && ping.away >= Math.max(first.away, least) && ping.away <= most(size))).slice(0, count - 1)];
  const good = pings.length === count
    && fits(size, [first]).length >= FEWEST_FITS
    && fits(size, pings).length === 1
    // Every clue is needed.
    && pings.every((ping) => fits(size, pings.filter((other) => other !== ping)).length > 1);
  return good ? pings : null;
}

/** One task. `taken` are places on the chart where something lies already, and `boat` is where the boat is. */
function taskFor(practice: Practice, size: number, wreck: Wreck, boat: Spot, taken: readonly Spot[], rng: Rng): Task {
  const kind = practice.skill as Kind;
  const fact = practice.fact.slice(kind.length + 1);
  const task = { practice, kind, size, wreck, boat, legs: [], back: false, pings: [] };
  const last = lastOf(task);
  const clear = (place: Spot, patient: boolean): boolean => !patient || !taken.some((other) => same(other, place));
  const free = (spot: Spot, patient: boolean): boolean => clear(placeOf(kind, spot), patient) && !same(boat, placeOf(kind, spot));
  const anywhere = (): Spot => ({ x: rng.int(0, last), y: rng.int(0, last) });
  if (kind === 'steps') {
    return until(fact, (patient) => {
      const legs = legsFor(fact, size, rng);
      const start = startFor(legs, size, rng);
      const target = start && legs.reduce(walk, start);
      // The help for a single leg lights the squares ahead, so there must be some to choose among.
      if (!target || (legs.length === 1 && ahead(start, legs[0]!.way, size) < FEWEST_FITS) || !clear(placeOf(kind, target), patient)) return null;
      return { ...task, legs, target, boat: placeOf(kind, start), back: fact === 'way-back' };
    });
  }
  if (kind === 'distance') {
    return until(fact, (patient) => {
      const target = anywhere();
      const pings = free(target, patient) ? pingsFor(fact, size, target, (at) => free(at, patient), rng) : null;
      return pings && { ...task, target, pings };
    });
  }
  const suits = (kind === 'grid' ? GRID : AXES)[fact]!;
  return until(fact, (patient) => {
    const target = anywhere();
    return suits(target.x, target.y, last) && free(target, patient) ? { ...task, target } : null;
  });
}

/** The tasks of one chart. `before` is the last one of the chart before, so that nothing is asked twice in a row. */
export function tasksFor(choosePractice: (count: number) => readonly Practice[], level: number, rng: Rng, before?: Task): Task[] {
  const size = sizeOf(level);
  const wrecks = rng.shuffle(WRECKS);
  // A chart is never smaller than the one before, but for a new visit.
  const from = before && before.size <= size ? placeOf(before.kind, before.target) : null;
  let boat: Spot = from ?? { x: rng.int(1, size - 2) + 0.5, y: rng.int(1, size - 2) + 0.5 };
  const taken: Spot[] = from ? [from] : [];
  return choosePractice(WRECKS_PER_LEVEL).map((practice, i) => {
    const task = taskFor(practice, size, wrecks[i % wrecks.length]!, boat, taken, rng);
    boat = placeOf(task.kind, task.target);
    taken.push(boat);
    return task;
  });
}

/** What is drawn on the chart to help: everything as places on it. */
export type Mark =
  /** A whole column or row, or for `axes` a whole line. */
  | { mark: 'column' | 'row'; at: number }
  | { mark: 'square'; at: Spot }
  /** A pencil line with an arrow. `own` is the way the player read it. */
  | { mark: 'way'; from: Spot; to: Spot; own?: boolean }
  | { mark: 'count'; at: Spot; count: number };

const ORIGIN: Spot = { x: 0, y: 0 };

/** After a miss: everything but the last step, and how the player's own answer was read if it was the wrong way round. */
export function helpFor(task: Task, given: Spot): Mark[] {
  const { kind, target, size, boat, legs, pings } = task;
  const swapped = isSwapped(task, given);
  switch (kind) {
    case 'grid': {
      const own = placeOf(kind, given);
      return [
        { mark: 'column', at: target.x },
        ...(swapped ? [{ mark: 'way', from: { x: own.x, y: 0 }, to: own, own: true }] as const : []),
      ];
    }
    case 'axes': {
      const along: Spot = { x: target.x, y: 0 };
      return [
        { mark: 'column', at: target.x },
        // On the bottom line this would end at the wreck.
        ...(target.x > 0 && target.y > 0 ? [{ mark: 'way', from: ORIGIN, to: along }] as const : []),
        ...(swapped ? [{ mark: 'way', from: ORIGIN, to: { x: given.x, y: 0 }, own: true }, { mark: 'way', from: { x: given.x, y: 0 }, to: given, own: true }].filter((way) => !same(way.from, way.to)) as Mark[] : []),
      ];
    }
    case 'steps': {
      const [first] = legs as [Leg];
      if (legs.length > 1) return [{ mark: 'way', from: boat, to: walk(boat, first) }];
      // One leg is all of it. Then every square that way is lit, without an arrow: its point would look like the answer.
      const start = spotAt(task, boat)!;
      return Array.from({ length: ahead(start, first.way, size) }, (_, i) => ({ mark: 'square', at: walk(start, { ...first, count: i + 1 }) }));
    }
    case 'distance':
      return fits(size, pings.slice(0, 1)).map((at) => ({ mark: 'square', at }));
  }
}

/** One moment while the game does it itself. */
export interface Moment {
  marks: readonly Mark[];
  boat: Spot;
}

/** After the last miss: step by step to the wreck. In the last moment the boat is there. */
export function showFor(task: Task): Moment[] {
  const { kind, target, size, boat, legs, pings } = task;
  const there = placeOf(kind, target);
  const moments: Moment[] = [];
  const marks: Mark[] = [];
  const add = (mark: Mark, at: Spot) => {
    marks.push(mark);
    moments.push({ marks: [...marks], boat: at });
  };
  /** Counts one leg, square by square. */
  const count = (from: Spot, leg: Leg, sails: boolean): Spot => {
    for (let i = 1; i <= leg.count; i += 1) {
      const at = walk(from, { ...leg, count: i });
      add({ mark: 'count', at, count: i }, sails ? at : boat);
    }
    return walk(from, leg);
  };
  switch (kind) {
    case 'grid':
      add({ mark: 'column', at: target.x }, boat);
      add({ mark: 'row', at: target.y }, boat);
      break;
    case 'steps':
      legs.reduce((at, leg) => count(at, leg, true), boat);
      break;
    case 'distance':
      pings.forEach((_, i) => moments.push({ marks: fits(size, pings.slice(0, i + 1)).map((at) => ({ mark: 'square', at })), boat }));
      break;
    case 'axes':
      count(count(ORIGIN, { way: 'east', count: target.x }, false), { way: 'north', count: target.y }, false);
      break;
  }
  moments.push({ marks: moments.at(-1)!.marks, boat: there });
  return moments;
}
