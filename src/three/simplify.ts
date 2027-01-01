import type { BufferGeometry } from 'three';
import { BufferAttribute, BufferGeometry as Geometry } from 'three';

/**
 * The same thing with fewer triangles, to be seen from far away: corners within
 * `grid` metres of each other become one, and triangles that vanish by it go.
 * Colours and light stay as they were.
 */
export function simplify(geometry: BufferGeometry, grid: number): BufferGeometry {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const place = plain.getAttribute('position');
  // One with a shape of its own for the shadow has it after what is seen.
  const corners = Math.min(place.count, geometry.index ? Infinity : geometry.drawRange.count);
  const cells = new Map<string, { sum: [number, number, number]; count: number }>();
  const cellOf = Array.from({ length: corners }, (_, i) => {
    const at = [place.getX(i), place.getY(i), place.getZ(i)] as const;
    const key = at.map((value) => Math.round(value / grid)).join();
    const cell = cells.get(key) ?? { sum: [0, 0, 0], count: 0 };
    at.forEach((value, axis) => (cell.sum[axis]! += value));
    cell.count += 1;
    cells.set(key, cell);
    return cell;
  });
  const kept: number[] = [];
  const seen = new Set<string>();
  const ids = new Map([...cells.values()].map((cell, id) => [cell, id]));
  for (let i = 0; i < corners; i += 3) {
    const [a, b, c] = [ids.get(cellOf[i]!)!, ids.get(cellOf[i + 1]!)!, ids.get(cellOf[i + 2]!)!];
    if (a === b || b === c || a === c) continue;
    // The same triangle twice is drawn once, but its back side is another one.
    const least = Math.min(a, b, c);
    const key = least === a ? `${a},${b},${c}` : least === b ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(i, i + 1, i + 2);
  }
  const light = new Geometry();
  for (const name of Object.keys(plain.attributes)) {
    const from = plain.getAttribute(name);
    const to = new Float32Array(kept.length * from.itemSize);
    kept.forEach((i, k) => {
      for (let n = 0; n < from.itemSize; n += 1) to[k * from.itemSize + n] = name === 'position' ? cellOf[i]!.sum[n]! / cellOf[i]!.count : from.getComponent(i, n);
    });
    light.setAttribute(name, new BufferAttribute(to, from.itemSize));
  }
  return light;
}
