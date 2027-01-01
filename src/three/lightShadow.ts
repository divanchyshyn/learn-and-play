import type { BufferGeometry, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { simplify } from './simplify';

/**
 * The same geometry, which casts the shadow of a simpler shape: without what is smaller than `grid` metres.
 * Both shapes lie in one geometry, and a mesh with `swapForShadow` draws the right one. The shadow is as
 * coarse as its own picture anyway, so the detail is only paid for where it is seen. `whole` needs an index, as all from `Solid` has.
 */
export function withLightShadow(whole: BufferGeometry, grid: number): BufferGeometry {
  const light = simplify(whole, grid);
  const both = mergeGeometries([whole, light]);
  const [start, count] = [whole.index!.count, light.index!.count];
  both.userData.ranges = { seen: [0, start], cast: [start, count] };
  both.setDrawRange(0, start);
  light.dispose();
  return both;
}

function draw({ geometry }: Mesh, shape: 'seen' | 'cast'): void {
  const ranges = geometry.userData.ranges as Record<typeof shape, [number, number]> | undefined;
  if (ranges) geometry.setDrawRange(...ranges[shape]);
}

/** Makes a mesh draw its simpler shape while the shadows are drawn, if its geometry has one. Call it once for a mesh. */
export function swapForShadow(mesh: Mesh): void {
  const before = mesh.onBeforeShadow;
  mesh.onBeforeShadow = (...all) => {
    before.apply(mesh, all);
    draw(mesh, 'cast');
  };
  mesh.onAfterShadow = () => draw(mesh, 'seen');
}
