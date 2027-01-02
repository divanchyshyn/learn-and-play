import type { Rng } from '../../maths';
import { cellAt, edgesOf } from './flat';
import type { Cover } from './flat';
import { formOf, PLAIN, waysOf } from './pieces';
import type { Form, PieceId, Way } from './pieces';

/** A plate of the rack in the hole, with the square that its lowest left corner is in. */
export interface Put extends Way {
  plate: number;
  x: number;
  y: number;
}
export interface Plate {
  id: PieceId;
  /** As it stands in the rack at first. */
  way: Way;
}

/** Room around the hole for what sticks out. */
const AIR = 4;
/** What is covered, with the air around it. */
export type Board = Uint8Array;
const index = ({ wide }: Cover, x: number, y: number): number => (y + AIR) * (wide + 2 * AIR) + x + AIR;
const boardOf = (hole: Cover): Board => {
  const board = new Uint8Array((hole.wide + 2 * AIR) * (hole.high + 2 * AIR));
  hole.cells.forEach((mask, i) => { board[index(hole, i % hole.wide, Math.floor(i / hole.wide))] = mask; });
  return board;
};

function fitsIn(hole: Cover, free: Board, { cells }: Form, x: number, y: number): boolean {
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i]!;
    if ((free[index(hole, x + cell[0], y + cell[1])]! & cell[2]) !== cell[2]) return false;
  }
  return true;
}
const flipIn = (hole: Cover, free: Board, { cells }: Form, x: number, y: number): void => {
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i]!;
    free[index(hole, x + cell[0], y + cell[1])]! ^= cell[2];
  }
};

/** What is still open of the hole, and what plates cover, inside it and outside. */
export function laid(hole: Cover, plates: readonly Plate[], puts: readonly Put[]): { open: Board; taken: Board } {
  const open = boardOf(hole);
  const taken = new Uint8Array(open.length);
  for (const { plate, x, y, ...way } of puts) for (const [cx, cy, mask] of formOf(plates[plate]!.id, way).cells) {
    const at = index(hole, x + cx, y + cy);
    open[at]! &= ~mask;
    taken[at]! |= mask;
  }
  return { open, taken };
}
/** Nothing of the hole is open. Plates never lie over each other, but one may stick out. */
export const isTight = (hole: Cover, plates: readonly Plate[], puts: readonly Put[]): boolean => laid(hole, plates, puts).open.every((mask) => mask === 0);
export function sticksOut(hole: Cover, plates: readonly Plate[], puts: readonly Put[]): boolean {
  const all = boardOf(hole);
  return laid(hole, plates, puts).taken.some((mask, i) => (mask & ~all[i]!) !== 0);
}
/** All of it is covered, and nothing sticks out. */
export const isFilled = (hole: Cover, plates: readonly Plate[], puts: readonly Put[]): boolean => isTight(hole, plates, puts) && !sticksOut(hole, plates, puts);

/**
 * Where a plate goes when a square is pressed: it covers that square, and lies where it fits if it can. Otherwise it sticks out. Null
 * when it would lie over another plate.
 */
export function snap(hole: Cover, plates: readonly Plate[], puts: readonly Put[], plate: number, way: Way, [px, py]: readonly [number, number]): Put | null {
  const form = formOf(plates[plate]!.id, way);
  const { open, taken } = laid(hole, plates, puts);
  let best: { put: Put; rank: number } | null = null;
  for (const [cx, cy] of form.cells) {
    const [x, y] = [px - cx, py - cy];
    if (x < -AIR || y < -AIR || x + form.wide > hole.wide + AIR || y + form.high > hole.high + AIR) continue;
    if (!form.cells.every(([dx, dy, mask]) => (taken[index(hole, x + dx, y + dy)]! & mask) === 0)) continue;
    const rank = (fitsIn(hole, open, form, x, y) ? 0 : 100) + Math.hypot(cx + 0.5 - form.wide / 2, cy + 0.5 - form.high / 2);
    if (!best || rank < best.rank - 1e-9) best = { put: { plate, ...way, x, y }, rank };
  }
  return best?.put ?? null;
}

/** More ways than this are never looked for. */
const ENOUGH = 500;
/** Every way to fill the hole with some of the plates, each used once. */
export function fillings(hole: Cover, plates: readonly Plate[]): Put[][] {
  const free = boardOf(hole);
  const found: Put[][] = [];
  const puts: Put[] = [];
  const used = plates.map(() => false);
  const lies = plates.map(({ id }) => waysOf(id).map((way) => ({ way, form: formOf(id, way) })));
  const fill = (from: number): void => {
    if (found.length >= ENOUGH) return;
    let i = from;
    while (i < free.length && free[i] === 0) i += 1;
    if (i === free.length) {
      found.push([...puts]);
      return;
    }
    // The first piece that is open has to be covered by something.
    const first = free[i]! & -free[i]!;
    const [x, y] = [(i % (hole.wide + 2 * AIR)) - AIR, Math.floor(i / (hole.wide + 2 * AIR)) - AIR];
    for (let plate = 0; plate < plates.length; plate += 1) {
      if (used[plate]) continue;
      for (const { way, form } of lies[plate]!) {
        for (const [cx, cy, mask] of form.cells) {
          if (!(mask & first) || !fitsIn(hole, free, form, x - cx, y - cy)) continue;
          flipIn(hole, free, form, x - cx, y - cy);
          used[plate] = true;
          puts.push({ plate, ...way, x: x - cx, y: y - cy });
          fill(i);
          puts.pop();
          used[plate] = false;
          flipIn(hole, free, form, x - cx, y - cy);
        }
      }
    }
  };
  fill(0);
  return found;
}

const sameWay = (id: PieceId, a: Way, b: Way): boolean => formOf(id, a).key === formOf(id, b).key;

const choose = (n: number, k: number): number => {
  let ways = 1;
  for (let i = 1; i <= k; i += 1) ways = (ways * (n - k + i)) / i;
  return ways;
};

/**
 * The chance of one who takes the best number of plates without looking at them, and turns them at random when they have to be turned. To find the
 * place in the hole is not counted, so the truth is lower.
 */
export function luckIn(hole: Cover, plates: readonly Plate[], all: readonly (readonly Put[])[] = fillings(hole, plates)): number {
  if (all.length >= ENOUGH) return 1;
  const sets = new Map<number, { count: number; chance: number }>();
  for (const puts of all) {
    const key = puts.reduce((bits, { plate }) => bits | (1 << plate), 0);
    const chance = puts.reduce((product, put) => {
      const { id, way } = plates[put.plate]!;
      return sameWay(id, way, put) ? product : product / waysOf(id).length;
    }, 1);
    sets.set(key, { count: puts.length, chance: Math.max(chance, sets.get(key)?.chance ?? 0) });
  }
  const by = Array<number>(plates.length + 1).fill(0);
  for (const { count, chance } of sets.values()) by[count]! += chance / choose(plates.length, count);
  return Math.max(...by);
}

/** The way to fill it that keeps most of what lies there already. */
export function nearestFilling(hole: Cover, plates: readonly Plate[], puts: readonly Put[]): Put[] {
  const same = (a: Put): boolean => puts.some((b) => samePut(plates, a, b));
  let best: { puts: Put[]; kept: number } | null = null;
  for (const one of fillings(hole, plates)) {
    const kept = one.filter(same).length;
    if (!best || kept > best.kept) best = { puts: one, kept };
  }
  // What lies there first, so that the next ones are what is missing.
  return best!.puts.toSorted((a, b) => Number(same(b)) - Number(same(a)));
}
/** The same plate, or one just like it, in the same place. */
export const samePut = (plates: readonly Plate[], a: Put, b: Put): boolean => {
  const [one, other] = [plates[a.plate]!.id, plates[b.plate]!.id];
  return one === other && a.x === b.x && a.y === b.y && sameWay(one, a, b);
};

/** What is filled and what is in the rack. */
export interface Hole {
  hole: Cover;
  plates: readonly Plate[];
}
export interface Mix {
  /** What fills the hole. */
  from: readonly PieceId[];
  count: number;
  /** What else may be in the rack. */
  others: readonly PieceId[];
  extra: number;
  /** They have to be turned. */
  turned: boolean;
  /** How large the hole is at most. */
  most: readonly [wide: number, high: number];
  /** A hole with more corners is a mess to look at. */
  corners: number;
}

/** Puts plates together, one beside the other, and cuts that out of the hull. Null when this try led nowhere. */
function grow({ from, count, most, corners }: Mix, rng: Rng): { hole: Cover; plates: Plate[] } | null {
  const first = rng.pick(from);
  const [wide, high] = most;
  let cover: Cover = { wide, high, cells: Array<number>(wide * high).fill(0) };
  const plates: Plate[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = i === 0 ? first : rng.pick(from);
    const places: { cover: Cover; way: Way; corners: number }[] = [];
    for (const way of i === 0 ? [rng.pick(waysOf(id))] : waysOf(id)) {
      const form = formOf(id, way);
      for (let y = 0; y + form.high <= high; y += 1) for (let x = 0; x + form.wide <= wide; x += 1) {
        if (form.cells.some(([cx, cy, mask]) => cellAt(cover, x + cx, y + cy) & mask)) continue;
        const cells = [...cover.cells];
        for (const [cx, cy, mask] of form.cells) cells[(y + cy) * wide + x + cx]! |= mask;
        const next = { wide, high, cells };
        const edges = edgesOf(next);
        if (edges?.length === 1) places.push({ cover: next, way, corners: edges[0]!.length });
      }
    }
    if (places.length === 0) return null;
    const least = Math.min(...places.map((place) => place.corners));
    const place = rng.pick(places.filter((one) => one.corners <= least + (rng.chance(0.4) ? 1 : 0)));
    cover = place.cover;
    plates.push({ id, way: place.way });
  }
  const edges = edgesOf(cover)![0]!;
  if (edges.length > corners) return null;
  return { hole: trimmed(cover), plates };
}

/** Without the empty rows and columns around it. */
export function trimmed(cover: Cover): Cover {
  const used = cover.cells.flatMap((mask, i) => (mask ? [[i % cover.wide, Math.floor(i / cover.wide)] as const] : []));
  const [left, right] = [Math.min(...used.map(([x]) => x)), Math.max(...used.map(([x]) => x))];
  const [low, top] = [Math.min(...used.map(([, y]) => y)), Math.max(...used.map(([, y]) => y))];
  const [wide, high] = [right - left + 1, top - low + 1];
  return { wide, high, cells: Array.from({ length: wide * high }, (_, i) => cellAt(cover, left + (i % wide), low + Math.floor(i / wide))) };
}

/** A hole that can be filled, and plates of which some are too many. Blindly it is right at most `luck` of the times. */
export function cutHole(mix: Mix, luck: number, rng: Rng): Hole {
  for (let i = 0; i < 2000; i += 1) {
    const grown = grow(mix, rng);
    if (!grown) continue;
    const { hole } = grown;
    const plates = [...grown.plates, ...Array.from({ length: mix.extra }, () => ({ id: rng.pick(mix.others), way: PLAIN }))];
    const extra = (at: number) => at >= grown.plates.length;
    const all = rng.shuffle(plates.map(({ id, way }, at): Plate => ({ id, way: mix.turned || extra(at) ? rng.pick(waysOf(id)) : way })));
    const ways = fillings(hole, all);
    if (luckIn(hole, all, ways) > luck) continue;
    const needsTurning = !ways.some((puts) => puts.every((put) => sameWay(all[put.plate]!.id, all[put.plate]!.way, put)));
    if (needsTurning === mix.turned) return { hole, plates: all };
  }
  throw new Error('No hole fits');
}
