import { Box3, Vector3 } from 'three';
import type { BufferGeometry } from 'three';

/** Closer than this, two shapes are welded together. */
const JOINED = 0.05;
const CELL = 0.4;

/** For tests: the pieces of a part that do not touch each other, each as the boxes of its triangles. */
export function loosePieces(geometry: BufferGeometry): Box3[][] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const at = flat.getAttribute('position');
  const boxes = Array.from({ length: at.count / 3 }, (_, i) =>
    new Box3().setFromPoints([0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, i * 3 + k))));

  const parent = boxes.map((_, i) => i);
  const root = (i: number): number => {
    let r = i;
    while (parent[r] !== r) r = parent[r] = parent[parent[r]!]!;
    return r;
  };
  const cells = new Map<string, number[]>();
  boxes.forEach((box, i) => {
    const wide = box.clone().expandByScalar(JOINED);
    const [from, to] = [wide.min, wide.max].map((p) => p.clone().divideScalar(CELL).floor()) as [Vector3, Vector3];
    for (let x = from.x; x <= to.x; x += 1) for (let y = from.y; y <= to.y; y += 1) for (let z = from.z; z <= to.z; z += 1) {
      const key = `${x} ${y} ${z}`;
      const near = cells.get(key) ?? [];
      for (const k of near) if (root(k) !== root(i) && wide.intersectsBox(boxes[k]!)) parent[root(k)] = root(i);
      near.push(i);
      cells.set(key, near);
    }
  });
  const pieces = new Map<number, Box3[]>();
  boxes.forEach((box, i) => {
    const piece = pieces.get(root(i));
    if (piece) piece.push(box);
    else pieces.set(root(i), [box]);
  });
  return [...pieces.values()];
}
