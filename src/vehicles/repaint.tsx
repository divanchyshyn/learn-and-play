import { useCallback } from 'react';
import { Color } from 'three';
import type { BufferGeometry } from 'three';
import { Model } from '../three';

/** Gives everything of one colour in something built with `Solid` another one. */
export function repaint(geometry: BufferGeometry, from: string, to: string): BufferGeometry {
  const colours = geometry.getAttribute('color');
  const [old, next] = [new Color(from), new Color(to)];
  for (let i = 0; i < colours.count; i += 1) {
    const off = Math.abs(colours.getX(i) - old.r) + Math.abs(colours.getY(i) - old.g) + Math.abs(colours.getZ(i) - old.b);
    if (off < 1e-4) colours.setXYZ(i, next.r, next.g, next.b);
  }
  return geometry;
}

/** A `Model` where the colour `from` is `to`, when there is one. */
export function Painted({ make, from, to }: { make: () => BufferGeometry; from: string; to?: string }) {
  const made = useCallback(() => (to ? repaint(make(), from, to) : make()), [make, from, to]);
  return <Model make={made} />;
}
