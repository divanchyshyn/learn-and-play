import { nearestFilling, samePut, sticksOut } from './filling';
import type { Put } from './filling';
import { boundsOf, cellAt, edgesOf, FULL, middleOf, movedBy, rectangle, sizeOf, turnedBy } from './flat';
import type { Cover, P2 } from './flat';
import { formOf, waysOf } from './pieces';
import type { Way } from './pieces';
import { isGiven, paintedOf, PARTS, platesOf, REACH, TABLE, wantedOf } from './rules';
import type { Made, Task, TaskOf } from './rules';
import { isSquareCorner, sidesOf } from './sorting';
import type { Sorted } from './sorting';
import type { Said } from './words';

/**
 * Everything that is seen and can be pressed, as plain data in metres: x to the right, y up from the ground and z out from the hull. The 3D
 * scene, the keys over it and the drawing without 3D are all made from this, so they never disagree. One square is one metre.
 */
export interface Picture {
  /** What must be seen. */
  frame: Box;
  /** The opening in the hull. */
  hole: readonly P2[] | null;
  /** Where the hull is bare, without seams and rivets. */
  bare: Box | null;
  /** A board of painted steel in front of the hull. */
  board: Box | null;
  /** Shelves that plates stand on: from, to and how high. */
  shelves: readonly (readonly [left: number, right: number, y: number])[];
  crate: Box | null;
  /** Painted lines. Heavy is the line of the mirror. */
  grid: readonly Line[];
  /** Ribs of the hull behind the hole, where the squares meet. */
  ribs: readonly Line[];
  sheets: readonly Sheet[];
  chalk: readonly Chalk[];
  keys: readonly Key[];
  /** Where it is welded when it is right. */
  joint: readonly P2[] | null;
}
export type Box = readonly [left: number, low: number, right: number, high: number];
export interface Line {
  from: P2;
  to: P2;
  z: number;
  heavy?: boolean;
}
/** `cover` is the paint of the hull, over what has been welded. */
export type Coat = 'steel' | 'paint' | 'given' | 'cover';
export interface Sheet {
  key: string;
  /** Around its own middle. */
  shape: readonly P2[];
  at: readonly [x: number, y: number, z: number];
  /** Anticlockwise, after it has been flipped. */
  turn: number;
  flip: boolean;
  coat: Coat;
  /** Grooves, in the shape. */
  lines: readonly (readonly [P2, P2])[];
  /** Chalk on the plate itself, which goes with it. */
  marks: readonly Chalk[];
  /** Seconds before it comes, when it was not there before. */
  delay: number;
}
export type Chalk =
  | { kind: 'dot'; at: P2; z: number }
  /** A square corner. */
  | { kind: 'square'; at: P2; to: readonly [P2, P2]; z: number }
  | { kind: 'line'; from: P2; to: P2; z: number; arrow?: boolean }
  | { kind: 'text'; at: P2; text: string; z: number };
export type Press =
  | { kind: 'choose'; id: number }
  | { kind: 'hold'; plate: number }
  | { kind: 'cell'; x: number; y: number }
  | { kind: 'size'; long: number; high: number };
export interface Key {
  name: string;
  press: Press;
  /** What can be pressed. */
  points: readonly P2[];
  z: number;
  label: string;
  pressed?: boolean;
  /** Drawn around what is chosen. */
  rim?: readonly P2[];
}

/** `answered`: the scene shows what the answer does. */
export type Moment = 'asking' | 'answered' | 'helping' | 'showing' | 'done';
export interface Now {
  task: Task;
  made: Made;
  /** The last answer. What helps is about that, and stays while the player goes on. */
  given: Made | null;
  moment: Moment;
  /** Something has been changed since the last answer. */
  changed: boolean;
  /** How far the game has come when it shows how it is done. */
  step: number;
  held: ({ plate: number } & Way) | null;
}

/** Seconds from one step to the next when the game shows it, and how many there are. */
export function stepsOf(task: Task): number {
  switch (task.kind) {
    case 'sort': return wantedOf(task).length;
    case 'compose': return nearestFilling(task.hole, task.plates, []).length;
    case 'mirror': return rowsToBuild(task).length;
    case 'parts': return task.plates.length;
    case 'squares': return task.hole.high;
    case 'make': return targetOf(task, null)[1];
  }
}

const EMPTY: Picture = { frame: [0, 0, 1, 1], hole: null, bare: null, board: null, shelves: [], crate: null, grid: [], ribs: [], sheets: [], chalk: [], keys: [], joint: null };
const sheet = (key: string, shape: readonly P2[], at: Sheet['at'], more: Partial<Sheet> = {}): Sheet => ({ key, shape, at, turn: 0, flip: false, coat: 'steel', lines: [], marks: [], delay: 0, ...more });
const block = (left: number, low: number, right: number, high: number): P2[] => [[left, low], [right, low], [right, high], [left, high]];

/** Out from the hull: the front of the board, what hangs on it, and what is chosen. */
/** The front of the ribs: in the hole, right behind where the plates go. */
const RIBS = -0.1;
const Z = { inHole: -0.02, over: 0.09, board: 0.34, hung: 0.44, chosen: 0.75, crate: 1.25 } as const;

/** Where the same things can stand in different ways: the one where they are seen largest. */
function largest<T extends { frame: Box }>(ways: readonly T[], aspect: number): T {
  const scale = ({ frame: [left, low, right, high] }: T): number => Math.min(aspect / (right - left), 1 / (high - low));
  return ways.reduce((best, way) => (scale(way) > scale(best) + 1e-9 ? way : best));
}

// Sorting

const CELL = 2.2;
function sorting(task: TaskOf<'sort'>, now: Now, aspect: number, t: Said): Picture {
  const { plates, rule } = task;
  const { moment, step } = now;
  const chosen = now.made.chosen;
  const layout = (columns: number) => {
    const lines = Math.ceil(plates.length / columns);
    const half = (columns * CELL) / 2;
    return { columns, lines, frame: [-half - 0.2, 0, half + 0.2, lines * CELL + 1.85] as Box };
  };
  const { columns, lines, frame } = largest([2, 3, 4, 5].map(layout), aspect);
  const board: Box = [frame[0] + 0.05, 1.5, frame[2] - 0.05, frame[3] - 0.05];
  const place = (i: number): P2 => {
    const line = Math.floor(i / columns);
    const inLine = line === lines - 1 ? plates.length - line * columns : columns;
    return [((i % columns) - (inLine - 1) / 2) * CELL, 1.62 + (lines - 1 - line + 0.5) * CELL];
  };
  const crateHalf = Math.min(3.1, frame[2] - 0.5);
  const wanted = wantedOf(task);
  // In the crate: what the player put there, and when the game shows it one more at a time.
  const inCrate = moment === 'answered' || moment === 'done' ? chosen : moment === 'showing' ? wanted.slice(0, step) : [];
  const marked = moment === 'helping' ? (now.given?.chosen ?? []) : moment === 'showing' ? wanted : [];
  const many = Math.max(inCrate.length, moment === 'showing' ? wanted.length : 0);
  const sheets = plates.map((plate, i) => {
    const [x, y] = place(i);
    const k = inCrate.indexOf(i);
    const lifted = k < 0 && chosen.includes(i) && moment !== 'showing' && moment !== 'done';
    const marks: Chalk[] = [];
    if (marked.includes(i)) {
      // As on a drawing: sides that are equally long have equally many short lines across them.
      if (rule === 'equal-four' || rule === 'equal-three') marks.push(...acrossSides(plate));
      else if (plate.pieces) for (const piece of plate.pieces) marks.push({ kind: 'dot', at: middleOf(piece), z: 0.06 });
      else plate.corners.forEach((at, c) => {
        const square = (rule === 'square' || rule === 'rectangle' || rule === 'square-corners' || rule === 'square-three') && isSquareCorner(plate.corners, c);
        marks.push(square ? { kind: 'square', at, to: [plate.corners.at(c - 1)!, plate.corners[(c + 1) % plate.corners.length]!], z: 0.06 } : { kind: 'dot', at, z: 0.06 });
      });
    }
    const lines = plate.pieces?.flatMap((piece) => piece.map((a, c): readonly [P2, P2] => [a, piece[(c + 1) % piece.length]!]).filter(([a, b]) => isInside(plate.points, a, b))) ?? [];
    return sheet(`plate ${i}`, plate.points, k < 0 ? [x, y, lifted ? Z.chosen : Z.hung] : [((k + 0.5) / many - 0.5) * crateHalf * 1.75, 1.05, Z.crate + (k % 2) * 0.16 - 0.08], { lines, marks });
  });
  return {
    ...EMPTY, frame, board, crate: [-crateHalf, 0, crateHalf, 0.95], sheets,
    keys: plates.map((plate, i) => {
      const at = place(i);
      const pressed = chosen.includes(i);
      return { name: `plate ${i}`, press: { kind: 'choose', id: i }, points: movedBy(rectangle(CELL - 0.06, CELL - 0.06), ...at), z: pressed ? Z.chosen : Z.hung, label: t.sorted(i + 1, plate), pressed, rim: movedBy(plate.points.map(([x, y]): P2 => [x * 1.06, y * 1.06]), ...at) };
    }),
  };
}
function acrossSides(plate: Sorted): Chalk[] {
  const sides = sidesOf(plate);
  const sorts: number[] = [];
  return sides.flatMap((long, i) => {
    let sort = sorts.findIndex((one) => Math.abs(one - long) < 0.03);
    if (sort < 0) sort = sorts.push(long) - 1;
    const [[ax, ay], [bx, by]] = [plate.corners[i]!, plate.corners[(i + 1) % plate.corners.length]!];
    const [dx, dy] = [(bx - ax) / long, (by - ay) / long];
    return Array.from({ length: sort + 1 }, (_, k): Chalk => {
      const along = long / 2 + (k - sort / 2) * 0.13;
      const [x, y] = [ax + dx * along, ay + dy * along];
      // Anticlockwise, so the plate is to the left.
      return { kind: 'line', from: [x, y], to: [x - dy * 0.24, y + dx * 0.24], z: 0.06 };
    });
  });
}
/** An edge that two pieces share, and not one of the plate itself. */
function isInside(points: readonly P2[], a: P2, b: P2): boolean {
  const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return points.every((p, i) => {
    const q = points[(i + 1) % points.length]!;
    return Math.abs((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.01;
  });
}

// Filling a hole

/** What lies in the hole after the first miss: what was right, and one more when that does not finish it. */
export function helpedPuts(task: TaskOf<'compose'>, puts: readonly Put[]): Put[] {
  const best = nearestFilling(task.hole, task.plates, puts);
  const kept = best.filter((put) => puts.some((one) => samePut(task.plates, put, one))).length;
  return best.slice(0, Math.min(best.length - 1, kept + 1));
}
/** What lies in the hole now. */
export const lying = ({ task, made, moment, changed, step }: Pick<Now, 'task' | 'made' | 'moment' | 'changed' | 'step'>): readonly Put[] => {
  if (task.kind !== 'compose') return [];
  if (moment === 'helping' && !changed) return helpedPuts(task, made.puts);
  return moment === 'showing' ? nearestFilling(task.hole, task.plates, made.puts).slice(0, step) : made.puts;
};

const GAP = 0.36;
/** Plates side by side on shelves, as they stand at first, the highest ones at the back. Under the hole, or beside it. */
function rack(task: TaskOf<'compose'>, wide: number, beside: boolean) {
  const forms = task.plates.map(({ id, way }, plate) => ({ plate, form: formOf(id, way) })).toSorted((a, b) => b.form.high - a.form.high || a.plate - b.plate);
  const shelves: { items: typeof forms; wide: number; high: number }[] = [];
  for (const item of forms) {
    let shelf = shelves.find((one) => one.wide + GAP + item.form.wide <= wide);
    if (!shelf) shelves.push(shelf = { items: [], wide: -GAP, high: item.form.high });
    shelf.items.push(item);
    shelf.wide += GAP + item.form.wide;
  }
  const middles = new Map<number, P2>();
  const lines: [number, number][] = [];
  let y = 0.4;
  for (const shelf of shelves.reverse()) {
    let x = -shelf.wide / 2;
    for (const { plate, form } of shelf.items) {
      middles.set(plate, [x + form.wide / 2, y + form.high / 2]);
      x += form.wide + GAP;
    }
    lines.push([y, shelf.wide]);
    y += shelf.high + GAP;
  }
  const { hole } = task;
  if (!beside) {
    const most = Math.max(...shelves.map((shelf) => shelf.wide), hole.wide + 0.5);
    const base = y + 0.25;
    return { middles, lines, left: -hole.wide / 2, base, ends: [-most / 2 - 0.1, most / 2 + 0.1] as const, frame: [-most / 2 - 0.35, 0, most / 2 + 0.35, base + hole.high + 0.45] as Box };
  }
  const most = Math.max(...shelves.map((shelf) => shelf.wide));
  const all = most + 1 + hole.wide;
  // The shelves to the left, and the hole as high as their middle.
  for (const [plate, [x, middle]] of middles) middles.set(plate, [x + (most - all) / 2, middle]);
  const base = Math.max(1.5, y / 2 + 0.2 - hole.high / 2);
  return { middles, lines, left: all / 2 - hole.wide, base, ends: [-all / 2 - 0.1, most - all / 2 + 0.1] as const, frame: [-all / 2 - 0.35, 0.15, all / 2 + 0.5, Math.max(base + hole.high + 0.45, y)] as Box };
}

function composing(task: TaskOf<'compose'>, now: Now, aspect: number, t: Said): Picture {
  const { hole, plates } = task;
  const { middles, lines, left, base, ends, frame } = largest([...[5, 5.8, 6.6, 7.5, 8.5, 9.5].map((wide) => rack(task, wide, false)), ...[3.6, 4.4, 5, 5.8, 6.6].map((wide) => rack(task, wide, true))], aspect);
  const puts = lying(now);
  const out = sticksOut(hole, plates, puts);
  const outline = movedBy(edgesOf(hole)![0]!, left, base);
  const places = plates.map(({ id, way }, plate) => {
    const put = puts.find((one) => one.plate === plate);
    const held = now.held?.plate === plate ? now.held : null;
    const lies: Way = put ?? held ?? way;
    const form = formOf(id, lies);
    const middle: P2 = put ? [left + put.x + form.wide / 2, base + put.y + form.high / 2] : middles.get(plate)!;
    return { id, put, held, lies, form, middle };
  });
  return {
    ...EMPTY, frame, hole: outline, joint: outline,
    shelves: lines.map(([y]) => [...ends, y] as const),
    ribs: gridIn(hole, left, base, RIBS),
    sheets: places.map(({ id, put, held, lies, middle }, plate) => {
      const plain = formOf(id, { turn: 0, flip: false });
      const shape = movedBy(plain.points, -plain.wide / 2, -plain.high / 2);
      return sheet(`plate ${plate}`, shape, [...middle, put ? (out ? Z.over : Z.inHole) : held ? 1.15 : 0.62], { turn: (-lies.turn * Math.PI) / 2, flip: lies.flip, coat: put && now.moment === 'done' ? 'cover' : 'steel' });
    }),
    keys: [
      ...places.flatMap(({ id, put, held, lies, form, middle }, plate): Key[] => {
        if (put) return [];
        const before = formOf(id, plates[plate]!.way);
        return [{
          name: `plate ${plate}`, press: { kind: 'hold', plate }, points: movedBy(rectangle(before.wide + GAP * 0.9, before.high + GAP * 0.9), ...middle), z: held ? 1.15 : 0.62,
          label: t.piece(plate + 1, id, lies, held ? 'held' : 'rack'), pressed: Boolean(held), rim: movedBy(form.points, middle[0] - form.wide / 2, middle[1] - form.high / 2),
        }];
      }),
      // From above, as it is read.
      ...Array.from({ length: hole.wide * hole.high }, (_, i): Key => {
        const [x, y] = [i % hole.wide, hole.high - 1 - Math.floor(i / hole.wide)];
        const there = puts.find((put) => formOf(plates[put.plate]!.id, put).cells.some(([cx, cy]) => put.x + cx === x && put.y + cy === y));
        const label = t.cell(hole.high - y, x + 1);
        return { name: `cell ${x} ${y}`, press: { kind: 'cell', x, y }, points: block(left + x, base + y, left + x + 1, base + y + 1), z: 0, label: there ? `${label}. ${t.piece(there.plate + 1, plates[there.plate]!.id, there, 'hole')}` : label };
      }),
    ],
  };
}

/** Where two squares of a cover meet. */
function gridIn(cover: Cover, left: number, low: number, z: number): Line[] {
  const lines: Line[] = [];
  for (let x = 1; x < cover.wide; x += 1) lines.push({ from: [left + x, low], to: [left + x, low + cover.high], z });
  for (let y = 1; y < cover.high; y += 1) lines.push({ from: [left, low + y], to: [left + cover.wide, low + y], z });
  return lines;
}

// The mirror

/** The rows from above, or from the left, that something is to be built in. */
export function rowsToBuild({ upright, wanted: { wide, high, cells } }: TaskOf<'mirror'>): number[][] {
  const rows = Array.from({ length: upright ? high : wide }, (_, k) => cells.flatMap((mask, i) => (mask && (upright ? high - 1 - Math.floor(i / wide) : i % wide) === k ? [i] : [])));
  return rows.filter((row) => row.length > 0);
}
/** A square, or the half of one that a mask says, around its own middle. */
export function tileOf(mask: number): readonly P2[] {
  const way = mask === FULL ? null : waysOf('corner').find((one) => formOf('corner', one).cells[0]![2] === mask)!;
  return (way ? formOf('corner', way).points : rectangle(1, 1).map(([x, y]): P2 => [x + 0.5, y + 0.5])).map(([x, y]) => [(x - 0.5) * 0.985, (y - 0.5) * 0.985]);
}

function mirroring(task: TaskOf<'mirror'>, now: Now, t: Said): Picture {
  const { given, wanted, upright } = task;
  const { wide, high } = given;
  const [left, low] = [-wide / 2, 1.5];
  const at = (i: number): P2 => [left + (i % wide) + 0.5, low + Math.floor(i / wide) + 0.5];
  const rows = rowsToBuild(task);
  const showing = now.moment === 'showing';
  const ready = showing ? new Set(rows.slice(0, now.step).flat()) : null;
  const built = wanted.cells.map((mask, i) => (ready ? (ready.has(i) ? mask : 0) : (now.made.built[i] ?? 0)));
  const chalk: Chalk[] = [];
  if (now.moment === 'helping') {
    // The first row that is not right yet, by the answer that was given. Its arrows go from the line to the outer edge, on both sides.
    const row = rows.find((cells) => cells.some((i) => wanted.cells[i] !== (now.given?.built[i] ?? 0))) ?? rows[0]!;
    const far = Math.max(...row.map((i) => Math.abs(upright ? at(i)[0] : at(i)[1] - low - high / 2) + 0.5));
    const along = upright ? at(row[0]!)[1] : at(row[0]!)[0];
    for (const side of [-1, 1]) {
      const to: P2 = upright ? [side * far, along] : [along, low + high / 2 + side * far];
      chalk.push({ kind: 'line', from: upright ? [0, along] : [along, low + high / 2], to, z: 0.2, arrow: true });
      for (let k = 1; k <= far; k += 1) chalk.push({ kind: 'dot', at: upright ? [side * (k - 0.5), along] : [along, low + high / 2 + side * (k - 0.5)], z: 0.2 });
    }
  }
  const middle = low + high / 2;
  return {
    ...EMPTY,
    frame: [left - 0.25, low - 0.16, -left + 0.25, low + high + 0.16], bare: [left - 0.3, low - 0.3, -left + 0.3, low + high + 0.3],
    grid: [
      ...[...gridIn(given, left, low, 0.012), ...[0, high].map((y): Line => ({ from: [left, low + y], to: [-left, low + y], z: 0.012 })), ...[0, wide].map((x): Line => ({ from: [left + x, low], to: [left + x, low + high], z: 0.012 }))],
      { from: upright ? [0, low - 0.3] : [left - 0.3, middle], to: upright ? [0, low + high + 0.3] : [-left + 0.3, middle], z: 0.14, heavy: true },
    ],
    sheets: [...given.cells.flatMap((mask, i) => (mask ? [sheet(`given ${i}`, tileOf(mask), [...at(i), 0.06], { coat: now.moment === 'done' ? 'cover' : 'given' })] : [])),
      ...built.flatMap((mask, i) => (mask ? [sheet(`built ${i} ${mask}`, tileOf(mask), [...at(i), 0.06], { coat: now.moment === 'done' ? 'cover' : 'steel' })] : []))],
    chalk,
    joint: edgesOf(wanted)?.[0] ? movedBy(edgesOf(wanted)![0]!, left, low) : null,
    keys: given.cells.flatMap((_, k): Key[] => {
      // From above, as it is read.
      const i = (high - 1 - Math.floor(k / wide)) * wide + (k % wide);
      if (isGiven(task, i)) return [];
      const [x, y] = [i % wide, Math.floor(i / wide)];
      return [{ name: `cell ${x} ${y}`, press: { kind: 'cell', x, y }, points: movedBy(rectangle(1, 1), ...at(i)), z: 0.06, label: t.cell(high - y, x + 1 - (upright && x >= REACH ? REACH : 0)), pressed: built[i]! > 0 }];
    }),
  };
}

// Parts of a plate

/** How far from each other the equal parts are pulled. */
const PULLED = 0.17;
function parting(task: TaskOf<'parts'>, now: Now, aspect: number, t: Said): Picture {
  const { plates, share } = task;
  const sizes = plates.map(({ points }) => {
    const [left, low, right, high] = boundsOf(points);
    return [right - left, high - low] as const;
  });
  const air = 0.42;
  const layout = (lines: readonly (readonly number[])[]) => {
    const wide = Math.max(...lines.map((line) => line.reduce((sum, i) => sum + sizes[i]![0] + air, air)));
    const middles: P2[] = [];
    let y = 0.75;
    for (const line of lines.toReversed()) {
      const high = Math.max(...line.map((i) => sizes[i]![1]));
      let x = -(line.reduce((sum, i) => sum + sizes[i]![0] + air, -air)) / 2;
      for (const i of line) {
        middles[i] = [x + sizes[i]![0] / 2, y + high / 2];
        x += sizes[i]![0] + air;
      }
      y += high + air;
    }
    return { middles, frame: [-wide / 2, 0.45, wide / 2, y - 0.1] as Box };
  };
  const { middles, frame } = largest([layout([[0, 1, 2]]), layout([[0, 1], [2]]), layout([[0], [1], [2]])], aspect);
  const pulled = now.moment === 'helping' || now.moment === 'showing';
  const wanted = paintedOf(task);
  const pieces = plates.flatMap(({ parts }, plate) => parts.map((points, part) => {
    const middle = middleOf(points);
    const group = Math.floor((part * share.of) / parts.length);
    const together = parts.slice((group * parts.length) / share.of, ((group + 1) * parts.length) / share.of).map(middleOf);
    const [gx, gy] = [together.reduce((sum, [x]) => sum + x, 0) / together.length, together.reduce((sum, [, y]) => sum + y, 0) / together.length];
    const away = pulled ? PULLED / Math.max(0.01, Math.hypot(gx, gy)) : 0;
    const at: P2 = [middles[plate]![0] + middle[0] + gx * away, middles[plate]![1] + middle[1] + gy * away];
    const id = plate * PARTS + part;
    const painted = now.moment === 'showing' ? (plate < now.step ? part < wanted[plate]! : false) : now.made.chosen.includes(id);
    return { plate, part, id, at, painted, shape: movedBy(points, -middle[0], -middle[1]) };
  }));
  return {
    ...EMPTY, frame, board: [frame[0], 0.3, frame[2], frame[3]],
    sheets: pieces.map(({ id, at, painted, shape }) => sheet(`part ${id}`, shape.map(([x, y]): P2 => [x * 0.97, y * 0.97]), [...at, Z.hung], { coat: painted ? 'paint' : 'steel' })),
    keys: pieces.map(({ plate, part, id, at, painted, shape }) => ({ name: `part ${id}`, press: { kind: 'choose', id }, points: movedBy(shape, ...at), z: Z.hung + 0.05, label: t.part(plate + 1, part + 1), pressed: painted })),
  };
}

// Squares in a hole, and a plate of so many squares

/** Squares beside each other in one plate, with grooves between them. */
function strip(key: string, count: number, high: number, left: number, low: number, z: number, more: Partial<Sheet> = {}): Sheet {
  const [w, h] = [count / 2, high / 2];
  return sheet(key, rectangle(count - 0.02, high - 0.02), [left + w, low + h, z], {
    ...more,
    lines: [...Array.from({ length: count - 1 }, (_, i): readonly [P2, P2] => [[i + 1 - w, -h], [i + 1 - w, h]]), ...Array.from({ length: high - 1 }, (_, i): readonly [P2, P2] => [[-w, i + 1 - h], [w, i + 1 - h]])],
  });
}
/** Each row from below: where it begins, and how long it is. */
export const rowsOf = (hole: Cover): { from: number; count: number }[] => Array.from({ length: hole.high }, (_, y) => {
  const cells = Array.from({ length: hole.wide }, (_unused, x) => cellAt(hole, x, y) > 0);
  return { from: cells.indexOf(true), count: cells.filter(Boolean).length };
});

function counting(task: TaskOf<'squares'>, now: Now): Picture {
  const { hole, lined } = task;
  const rows = rowsOf(hole);
  const [left, low] = [-hole.wide / 2, 1.5];
  const given = now.made.number;
  const z = Z.inHole;
  const chalk: Chalk[] = [];
  const sheets: Sheet[] = [];
  const beside = -left + 0.55;
  const number = (y: number, count: number) => chalk.push({ kind: 'text', at: [beside, low + y + 0.5], text: String(count), z: 0.03 });
  if (now.moment === 'answered' || now.moment === 'done') {
    let rest = given;
    rows.forEach(({ from, count }, y) => {
      const here = Math.min(rest, count);
      rest -= here;
      if (here > 0) sheets.push(strip(`row ${y}`, here, 1, left + from, low + y, z, { delay: y * 0.22, coat: now.moment === 'done' ? 'cover' : 'steel' }));
    });
    // What there was no room for stands on the ground.
    if (rest > 0) {
      const count = Math.min(rest, hole.wide);
      sheets.push(strip('left over', count, 1, -count / 2, 0.06, 0.8, { delay: rows.length * 0.22 }));
    }
  } else if (now.moment === 'helping') {
    rows.forEach(({ from, count }, y) => {
      if (rows.findIndex((row) => row.count === count) !== y) return;
      sheets.push(strip(`help ${y}`, count, 1, left + from, low + y, z));
      number(y, count);
    });
  } else if (now.moment === 'showing') {
    let all = 0;
    rows.slice(0, now.step).forEach(({ from, count }, y) => {
      sheets.push(strip(`row ${y}`, count, 1, left + from, low + y, z));
      number(y, all += count);
    });
  }
  const outline = movedBy(edgesOf(hole)![0]!, left, low);
  // Short lines outside the hole where the squares are not drawn in it.
  const ticks = lined ? [] : gridIn(hole, left, low, 0.012).flatMap(({ from, to }): Line[] => (from[0] === to[0]
    ? [{ from: [from[0], from[1] - 0.3], to: [from[0], from[1] - 0.04], z: 0.012 }, { from: [to[0], to[1] + 0.04], to: [to[0], to[1] + 0.3], z: 0.012 }]
    : [{ from: [from[0] - 0.3, from[1]], to: [from[0] - 0.04, from[1]], z: 0.012 }, { from: [to[0] + 0.04, to[1]], to: [to[0] + 0.3, to[1]], z: 0.012 }]));
  return { ...EMPTY, frame: [left - 1, 0, -left + 1, low + hole.high + 0.5], hole: outline, joint: outline, ribs: lined ? gridIn(hole, left, low, RIBS) : [], grid: ticks, sheets, chalk };
}

/** The plate that is asked for, as near as can be to the one that was made: long and high. */
export function targetOf(task: TaskOf<'make'>, plate: Made['plate']): readonly [long: number, high: number] {
  const ways = platesOf(task);
  return ways.find(([, high]) => high === plate?.[1] && high > 1) ?? ways.find(([long]) => long === plate?.[0]) ?? ways.find(([long, high]) => long > 1 && high > 1) ?? ways[0]!;
}

function making(task: TaskOf<'make'>, now: Now, t: Said): Picture {
  const [left, low] = [-TABLE.long / 2, 0.75];
  const { plate } = now.made;
  const target = targetOf(task, now.given?.plate ?? null);
  const sheets: Sheet[] = [];
  const chalk: Chalk[] = [];
  const number = (at: P2, count: number) => chalk.push({ kind: 'text', at, text: String(count), z: Z.board + 0.02 });
  const helps = now.moment === 'helping';
  if (now.moment === 'showing') {
    for (let y = 0; y < Math.min(now.step, target[1]); y += 1) {
      sheets.push(strip(`row ${y}`, target[0], 1, left, low + y, Z.hung));
      number([left - 0.45, low + y + 0.5], target[0] * (y + 1));
    }
  } else if (helps) {
    // The numbers stay when the player makes another plate.
    if (task.high === null) number([left - 0.45, low + 0.5], target[0]);
    else for (let x = 0; x < Math.min(2, target[0] - 1); x += 1) number([left + x + 0.5, low - 0.28], target[1] * (x + 1));
    if (!now.changed) {
      if (task.high === null) sheets.push(strip('help', target[0], 1, left, low, Z.hung));
      else for (let x = 0; x < Math.min(2, target[0] - 1); x += 1) sheets.push(strip(`help ${x}`, 1, target[1], left + x, low, Z.hung));
    }
  }
  if (plate && now.moment !== 'showing' && (!helps || now.changed)) sheets.push(strip(`made ${plate.join()}`, plate[0], plate[1], left, low, Z.hung, { coat: now.moment === 'done' ? 'paint' : 'steel' }));
  const all: Cover = { wide: TABLE.long, high: TABLE.high, cells: [] };
  return {
    ...EMPTY, frame: [left - 0.66, 0.3, -left + 0.04, low + TABLE.high + 0.2], board: [left - 0.8, 0.15, -left + 0.3, low + TABLE.high + 0.35],
    grid: [...gridIn(all, left, low, Z.board + 0.012), { from: [left, low], to: [-left, low], z: Z.board + 0.012, heavy: true }, { from: [left, low], to: [left, low + TABLE.high], z: Z.board + 0.012, heavy: true }],
    sheets, chalk,
    joint: plate ? block(left, low, left + plate[0], low + plate[1]) : null,
    keys: Array.from({ length: TABLE.long * TABLE.high }, (_, i): Key => {
      const [x, y] = [i % TABLE.long, TABLE.high - 1 - Math.floor(i / TABLE.long)];
      return { name: `size ${x + 1} ${y + 1}`, press: { kind: 'size', long: x + 1, high: y + 1 }, points: block(left + x, low + y, left + x + 1, low + y + 1), z: Z.hung, label: t.size(x + 1, y + 1), pressed: plate?.[0] === x + 1 && plate[1] === y + 1 };
    }),
  };
}

export function pictureOf(now: Now, aspect: number, t: Said): Picture {
  const { task } = now;
  switch (task.kind) {
    case 'sort': return sorting(task, now, aspect, t);
    case 'compose': return composing(task, now, aspect, t);
    case 'mirror': return mirroring(task, now, t);
    case 'parts': return parting(task, now, aspect, t);
    case 'squares': return counting(task, now);
    case 'make': return making(task, now, t);
  }
}

/** How much there is, where the answer is a number. */
export const countIn = (task: Task): number => (task.kind === 'squares' ? sizeOf(task.hole) : task.kind === 'make' ? task.count : 0);
/** Where a sheet is, corner by corner. */
export const cornersOf = ({ shape, at, turn, flip }: Sheet): P2[] => turnedBy(flip ? shape.map(([x, y]): P2 => [-x, y]) : shape, turn, [at[0], at[1]]);
