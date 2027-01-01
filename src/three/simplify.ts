import { BufferAttribute, BufferGeometry } from 'three';

/** Gives every three whole numbers an id of their own, counted from 0. An open hash table, because this runs for 100,000 corners while a scene opens. */
class Triples {
  count = 0;
  private readonly mask: number;
  private readonly slots: Int32Array;
  private readonly keys: Int32Array;

  constructor(most: number) {
    const size = 1 << (33 - Math.clz32(Math.max(8, most)));
    this.mask = size - 1;
    this.slots = new Int32Array(size);
    this.keys = new Int32Array(most * 3);
  }

  idOf(a: number, b: number, c: number): number {
    const { keys, slots, mask } = this;
    let hash = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
    hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
    let slot = (hash ^ (hash >>> 13)) & mask;
    for (let id = slots[slot]!; id !== 0; id = slots[slot]!) {
      const at = (id - 1) * 3;
      if (keys[at] === a && keys[at + 1] === b && keys[at + 2] === c) return id - 1;
      slot = (slot + 1) & mask;
    }
    const at = this.count * 3;
    keys[at] = a;
    keys[at + 1] = b;
    keys[at + 2] = c;
    slots[slot] = ++this.count;
    return this.count - 1;
  }
}

/**
 * The same thing with fewer triangles, to be seen from far away: corners within
 * `grid` metres of each other become one, and triangles that vanish by it go.
 * Colours and light stay as they were. What it gives always has an index.
 */
export function simplify(geometry: BufferGeometry, grid: number): BufferGeometry {
  const place = geometry.getAttribute('position').array;
  const points = place.length / 3;
  const index = geometry.index?.array;
  // One with a shape of its own for the shadow has it after what is seen.
  const corners = Math.min(index?.length ?? points, geometry.drawRange.count);
  const cells = new Triples(points);
  const cellOf = new Int32Array(points).fill(-1);
  const sums = new Float64Array(points * 3);
  const counts = new Int32Array(points);
  for (let i = 0; i < corners; i += 1) {
    const point = index ? index[i]! : i;
    const [x, y, z] = [place[point * 3]!, place[point * 3 + 1]!, place[point * 3 + 2]!];
    let cell = cellOf[point]!;
    if (cell < 0) cell = cellOf[point] = cells.idOf(Math.round(x / grid), Math.round(y / grid), Math.round(z / grid));
    sums[cell * 3]! += x;
    sums[cell * 3 + 1]! += y;
    sums[cell * 3 + 2]! += z;
    counts[cell]! += 1;
  }

  const seen = new Triples(corners / 3);
  /** The new number of each point that is still used, and the old number of each new one. */
  const numbers = new Int32Array(points).fill(-1);
  const kept = new Int32Array(points);
  const drawn = new Uint32Array(corners);
  let [used, length] = [0, 0];
  for (let i = 0; i < corners; i += 3) {
    const p = index ? index[i]! : i;
    const q = index ? index[i + 1]! : i + 1;
    const r = index ? index[i + 2]! : i + 2;
    const [a, b, c] = [cellOf[p]!, cellOf[q]!, cellOf[r]!];
    if (a === b || b === c || a === c) continue;
    // The same triangle twice is drawn once, but its back side is another one.
    const before = seen.count;
    if (a < b && a < c) seen.idOf(a, b, c);
    else if (b < c) seen.idOf(b, c, a);
    else seen.idOf(c, a, b);
    if (seen.count === before) continue;
    if (numbers[p]! < 0) { numbers[p] = used; kept[used++] = p; }
    if (numbers[q]! < 0) { numbers[q] = used; kept[used++] = q; }
    if (numbers[r]! < 0) { numbers[r] = used; kept[used++] = r; }
    drawn[length++] = numbers[p]!;
    drawn[length++] = numbers[q]!;
    drawn[length++] = numbers[r]!;
  }

  const light = new BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) {
    const { array: from, itemSize } = geometry.getAttribute(name);
    const to = new Float32Array(used * itemSize);
    if (name === 'position') {
      for (let k = 0; k < used; k += 1) {
        const cell = cellOf[kept[k]!]!;
        for (let n = 0; n < 3; n += 1) to[k * 3 + n] = sums[cell * 3 + n]! / counts[cell]!;
      }
    } else {
      for (let k = 0; k < used; k += 1) for (let n = 0; n < itemSize; n += 1) to[k * itemSize + n] = from[kept[k]! * itemSize + n]!;
    }
    light.setAttribute(name, new BufferAttribute(to, itemSize));
  }
  const all = drawn.subarray(0, length);
  return light.setIndex(new BufferAttribute(used <= 65_535 ? Uint16Array.from(all) : all.slice(), 1));
}
