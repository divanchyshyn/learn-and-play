import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';

/**
 * Cuts something that lies around the whole fjord into parts by their direction from the middle, so that only those in
 * the picture are drawn. They share their corners, so no seam shows and it takes no more room.
 */
export function sectors(whole: BufferGeometry, count: number): BufferGeometry[] {
  const at = whole.getAttribute('position');
  const corners = whole.index?.count ?? at.count;
  const corner = (i: number): number => whole.index?.getX(i) ?? i;
  const indices = Array.from({ length: count }, (): number[] => []);
  for (let i = 0; i < corners; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    const turn = Math.atan2(at.getZ(a) + at.getZ(b) + at.getZ(c), at.getX(a) + at.getX(b) + at.getX(c)) / (Math.PI * 2) + 0.5;
    indices[Math.min(count - 1, Math.floor(turn * count))]!.push(a, b, c);
  }
  const point = new Vector3();
  return indices.filter((index) => index.length > 0).map((index) => {
    const part = new BufferGeometry();
    for (const [name, attribute] of Object.entries(whole.attributes)) part.setAttribute(name, attribute);
    part.setIndex(new BufferAttribute(new Uint32Array(index), 1));
    // By itself three would measure all the corners, also those of the other parts.
    const sphere = new Sphere();
    for (const i of index) sphere.center.add(point.fromBufferAttribute(at, i));
    sphere.center.divideScalar(index.length);
    for (const i of index) sphere.radius = Math.max(sphere.radius, sphere.center.distanceTo(point.fromBufferAttribute(at, i)));
    part.boundingSphere = sphere;
    return part;
  });
}
