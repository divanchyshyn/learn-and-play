import { PlaneGeometry, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sectors } from './sectors';

it('cuts a thing into parts without losing a triangle, and knows where each of them is', () => {
  const whole = new PlaneGeometry(20, 20, 12, 12).rotateX(-Math.PI / 2);
  const triangles = (index: ArrayLike<number>): string[] => Array.from({ length: index.length / 3 }, (_, i) => [index[i * 3], index[i * 3 + 1], index[i * 3 + 2]].join());
  for (const from of [whole, whole.toNonIndexed()]) {
    const parts = sectors(from, 8);
    expect(parts).toHaveLength(8);
    const all = parts.flatMap((part) => triangles(part.index!.array));
    const before = triangles(from.index?.array ?? Array.from({ length: from.getAttribute('position').count }, (_, i) => i));
    expect(all.sort()).toEqual(before.sort());
    for (const part of parts) {
      const { center, radius } = part.boundingSphere!;
      expect(radius).toBeLessThan(10);
      for (const i of part.index!.array) expect(center.distanceTo(new Vector3().fromBufferAttribute(part.getAttribute('position'), i))).toBeLessThanOrEqual(radius + 1e-6);
    }
  }
});
