import { BoxGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, paint, placed, quayEdge, quayTyre, Solid } from '../../three';
import type { Point } from '../../three';
import { bar, beam, box, rod, turned } from '../../three/shapes';

/** The top of the quay above the sea. The road and the bridge are level with it. */
export const TOP = 2;
/** How deep a beam is, and how wide the bridge is. */
export const DEEP = 0.85;
export const WIDE = 3.4;
/** From the top of the bridge up to the hook. */
export const SLING = 4;
/** The quay behind the opening begins here. */
export const BACK = -5.2;

const steel = finish.darkSteel;
const colours = ['#8a2a1c', '#27506a'].map((colour) => finish.painted(colour, 0.35));
const yellow = finish.painted(paint.safetyYellow, 0.4);

/** The concrete around an opening `gap` wide, and open towards the player. */
export function dockGround(gap: number): BufferGeometry {
  const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const shelf = TOP - DEEP;
  return mergeGeometries([
    block(-60, 0, -4, TOP, -60, 4.5),
    block(gap, gap + 60, -4, TOP, -60, 4.5),
    block(0, gap, -4, TOP, -60, BACK),
    // Shelves in the walls that the ends of the bridge rest on.
    block(0, 0.4, -4, shelf, -2.4, 2.4),
    block(gap - 0.4, gap, -4, shelf, -2.4, 2.4),
  ]);
}

export function dockEdges(gap: number): BufferGeometry {
  const y = TOP + 0.13;
  const at = WIDE / 2 + 0.3;
  const lines: [Point, Point][] = [
    [[-40, y, 4.37], [-0.13, y, 4.37]], [[gap + 0.13, y, 4.37], [gap + 40, y, 4.37]],
    [[0.13, y, BACK - 0.13], [gap - 0.13, y, BACK - 0.13]],
    [[-0.13, y, BACK], [-0.13, y, -at]], [[-0.13, y, at], [-0.13, y, 4.2]],
    [[gap + 0.13, y, BACK], [gap + 0.13, y, -at]], [[gap + 0.13, y, at], [gap + 0.13, y, 4.2]],
  ];
  return mergeGeometries([
    ...lines.map(([from, to]) => quayEdge(from, to)),
    ...[-3, -8, gap + 3, gap + 8].map((x) => placed(quayTyre(), [x, TOP, 4.5], 90)),
  ]);
}

/** Beams joined end to end along +x from the origin, with their top at y = 0. */
export function span(lengths: readonly number[]): BufferGeometry {
  const solid = new Solid();
  let from = 0;
  lengths.forEach((length, i) => {
    const colour = colours[i % 2]!;
    const [long, middle] = [Math.max(0.05, length - 0.04), from + length / 2];
    for (const z of [-1.35, 1.35]) {
      solid.add(bar(long, 0.07, 0.5).translate(middle, -0.13, z), colour);
      solid.add(bar(long, DEEP - 0.2, 0.06).translate(middle, -0.1 - (DEEP - 0.1) / 2, z), colour);
      solid.add(bar(long, 0.07, 0.5).translate(middle, -DEEP + 0.035, z), colour);
      const ribs = Math.max(1, Math.round(length / 1.4));
      for (let k = 0; k <= ribs; k += 1) solid.add(bar(0.05, DEEP - 0.2, 0.42).translate(from + 0.05 + ((long - 0.06) * k) / ribs, -0.1 - (DEEP - 0.1) / 2, z), colour);
      // Kerbs, so that nobody drives off.
      solid.add(bar(long, 0.14, 0.12).translate(middle, 0.07, z * 1.2), yellow);
    }
    const planks = Math.max(1, Math.round(length / 0.5));
    for (let k = 0; k < planks; k += 1) solid.add(bar((long / planks) * 0.92, 0.1, WIDE - 0.1).translate(from + 0.02 + (long * (k + 0.5)) / planks, -0.05, 0), finish.timber);
    from += length;
    // Splice plates with bolts where two beams meet.
    if (i < lengths.length - 1) for (const z of [-1.35, 1.35]) solid.add(bar(0.5, 0.4, 0.14).translate(from, -DEEP / 2 - 0.05, z), steel);
  });
  return solid.build();
}

/** Beams side by side under one deck, `long` metres. */
export function sideBySide(count: number, long: number): BufferGeometry {
  const solid = new Solid();
  const apart = Math.min(0.55, (WIDE - 0.5) / Math.max(1, count - 1));
  for (let i = 0; i < count; i += 1) {
    const z = (i - (count - 1) / 2) * apart;
    const colour = colours[i % 2]!;
    const flange = Math.min(0.24, apart * 0.8);
    solid.add(bar(long, 0.07, flange).translate(long / 2, -0.13, z), colour);
    solid.add(bar(long, DEEP - 0.2, 0.06).translate(long / 2, -0.1 - (DEEP - 0.1) / 2, z), colour);
    solid.add(bar(long, 0.07, flange).translate(long / 2, -DEEP + 0.035, z), colour);
  }
  const planks = Math.round(long / 0.5);
  for (let k = 0; k < planks; k += 1) solid.add(bar((long / planks) * 0.92, 0.1, WIDE - 0.1).translate((long * (k + 0.5)) / planks, -0.05, 0), finish.timber);
  return solid.build();
}

/** Four slings from the hook, which is SLING above the middle of a load of this length. */
export function slings(long: number): BufferGeometry {
  const solid = new Solid();
  for (const side of [-1, 1]) for (const z of [-1.35, 1.35]) solid.add(rod([long / 2, SLING, 0], [long / 2 + side * long * 0.32, 0, z], 0.03, 5), finish.steel);
  return solid.build();
}

/** Beams in store, on timber: one on each row, with the ends in line at x = 0. */
export function store(lengths: readonly number[], places: readonly Point[]): BufferGeometry {
  const solid = new Solid();
  lengths.forEach((length, i) => {
    const [x, y, z] = places[i]!;
    const colour = colours[i % 2]!;
    solid.add(bar(length, 0.08, 0.5).translate(x - length / 2, y + 0.72, z), colour);
    solid.add(bar(length, 0.6, 0.06).translate(x - length / 2, y + 0.42, z), colour);
    solid.add(bar(length, 0.08, 0.5).translate(x - length / 2, y + 0.12, z), colour);
  });
  return solid.build();
}

/** A wire with a cross-piece at each end, to show a distance. Along +x. */
export function measure(long: number): BufferGeometry {
  return new Solid()
    .add(rod([0, 0, 0], [long, 0, 0], 0.045), yellow)
    .add(rod([0, -0.3, 0], [0, 0.3, 0], 0.045), yellow)
    .add(rod([long, -0.3, 0], [long, 0.3, 0], 0.045), yellow)
    .build();
}

/** The body of a lorry, 7.2 m long, driving along +x. Its middle is at x = 0 and it stands on y = 0. */
export function lorry(): BufferGeometry {
  const solid = new Solid();
  const cab = finish.painted('#2c5e57', 0.35);
  for (const z of [-0.45, 0.45]) solid.add(box(7, 0.24, 0.14, 0.02).translate(-0.05, 0.86, z), steel);
  solid.add(box(1.75, 1.1, 2.3, 0.1).translate(2.6, 1.3, 0), cab);
  solid.add(box(1.6, 1.05, 2.22, 0.12).translate(2.54, 2.3, 0), cab);
  solid.add(box(0.06, 0.78, 1.95, 0.02).translate(3.34, 2.32, 0), finish.glass);
  for (const z of [-1.11, 1.11]) solid.add(box(0.85, 0.6, 0.05, 0.02).translate(2.65, 2.35, z), finish.glass);
  solid.add(box(0.22, 0.4, 2.36, 0.04).translate(3.46, 0.78, 0), steel);
  for (const z of [-0.85, 0.85]) {
    solid.add(box(0.06, 0.2, 0.36, 0.02).translate(3.58, 0.84, z), finish.painted('#f3ead2', 0));
    solid.add(rod([3.2, 2.5, z * 1.5], [3.35, 2.5, z * 1.55], 0.03, 5), steel);
    solid.add(bar(0.06, 0.4, 0.22).translate(3.32, 2.35, z * 1.62), steel);
  }
  solid.add(rod([1.55, 1, -0.95], [1.55, 3.05, -0.95], 0.07, 8), finish.steel);
  // The bed, and what it carries.
  solid.add(box(5.2, 0.16, 2.4, 0.03).translate(-0.95, 1.08, 0), finish.timber);
  for (const x of [-2.6, -1.4]) for (const z of [-0.95, 0.95]) solid.add(beam([x, 0.98, z], [x, 0.72, z], 0.08), steel);
  for (const [x, z] of [[-2.2, 0.55], [-2.2, -0.55], [-0.95, 0.55], [-0.95, -0.55], [0.3, 0.55], [0.3, -0.55]] as const) {
    solid.add(turned([[0, 0], [0, 0.5], [0.08, 0.52], [0.16, 0.5], [0.9, 0.5], [0.98, 0.52], [1.06, 0.5], [1.06, 0]], 18).translate(x, 1.16, z), finish.painted(z > 0 ? '#8d6a24' : '#4d5f58', 0.6));
  }
  solid.add(bar(0.05, 0.12, 2.2).translate(-3.55, 0.95, 0), finish.painted('#8a2a1c', 0.2));
  return solid.build();
}

/** Where the axles are, along the lorry. */
export const AXLES = [2.35, -1.55, -2.6] as const;
export const WHEEL = 0.5;

/** One axle with its wheels, turning around z. */
export function axle(): BufferGeometry {
  const solid = new Solid().add(rod([0, 0, -1], [0, 0, 1], 0.07, 8), steel);
  for (const side of [-1, 1]) {
    solid.add(turned([[-0.15, 0.27], [-0.16, 0.44], [-0.1, WHEEL], [0.1, WHEEL], [0.16, 0.44], [0.15, 0.27], [-0.15, 0.27]], 20).rotateX(Math.PI / 2).translate(0, 0, side), finish.rubber);
    solid.add(turned([[-0.12, 0], [-0.12, 0.27], [0.12, 0.27], [0.06, 0.12], [0.12, 0]], 16).rotateX((side * Math.PI) / 2).translate(0, 0, side), finish.steel);
    for (let k = 0; k < 5; k += 1) solid.add(rod([Math.cos(k * 1.257) * 0.18, Math.sin(k * 1.257) * 0.18, side * 1.1], [Math.cos(k * 1.257) * 0.18, Math.sin(k * 1.257) * 0.18, side * 1.16], 0.025, 5), steel);
  }
  return solid.build();
}
