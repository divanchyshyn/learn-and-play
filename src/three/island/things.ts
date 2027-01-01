import { BufferAttribute } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Lamp } from '../harbour/Lamps';
import { bar, box, cable, rod, skin, turned } from '../shapes';
import type { Point } from '../shapes';
import { landedCod } from '../life/fish';
import { torso } from '../life/people';
import { simplify } from '../simplify';
import { finish, Solid } from '../solid';
import type { Finish } from '../solid';

/** Small things that people use, for the harbour and the quarter. Each stands on y = 0. */

const wood = finish.timber;
const iron = finish.painted('#2a3134', 0.3);

export function bench(): BufferGeometry {
  const solid = new Solid();
  for (const z of [-0.18, 0, 0.18]) solid.add(bar(1.9, 0.05, 0.14).translate(0, 0.45, z), wood);
  for (const y of [0.65, 0.85]) solid.add(bar(1.9, 0.13, 0.04).translate(0, y, -0.28), wood);
  for (const x of [-0.75, 0.75]) solid.add(bar(0.06, 0.45, 0.45).translate(x, 0.22, 0), iron).add(bar(0.06, 0.5, 0.06).translate(x, 0.68, -0.25), iron);
  return solid.build();
}

/** A tree tub of planks, empty. */
export const tub = (): BufferGeometry => new Solid().add(box(1.5, 0.8, 1.5, 0.04).translate(0, 0.4, 0), wood).add(bar(1.36, 0.06, 1.36).translate(0, 0.81, 0), { ...finish.painted('#33281e', 0.4), roughness: 1 }).build();

/** A lamp post in the old style, lit at 3.9 m. */
export const streetLamp = (): BufferGeometry => new Solid()
  .add(turned([[0, 0.16], [0.4, 0.13], [0.5, 0.06], [3.6, 0.045], [3.65, 0.13], [3.7, 0.13]], 8), iron)
  .add(turned([[4.12, 0.24], [4.3, 0.08], [4.4, 0]], 8), iron).add(turned([[3.7, 0.1], [4.12, 0.19]], 8), finish.painted('#fff0cf', 0)).build();

/** A pot for lobsters, and a stack of them. */
export function pots(): BufferGeometry {
  const solid = new Solid();
  const net = finish.painted('#3b5a4a', 0.6);
  for (const [x, y, z, turn] of [[0, 0, 0, 0], [0.1, 0, 0.75, 0.1], [-0.05, 0.42, 0.3, -0.12], [0.05, 0, -0.8, -0.05]] as const) {
    const put = (g: BufferGeometry) => g.rotateY(turn).translate(x, y, z);
    solid.add(put(bar(0.95, 0.05, 0.6).translate(0, 0.03, 0)), wood);
    for (const dx of [-0.42, 0, 0.42]) solid.add(put(cable([[dx, 0.05, -0.28], [dx, 0.32, -0.22], [dx, 0.42, 0], [dx, 0.32, 0.22], [dx, 0.05, 0.28]], 0.02, 5, 3)), wood);
    solid.add(put(turned([[-0.44, 0.24], [0.44, 0.24]], 7).rotateZ(Math.PI / 2).translate(0, 0.17, 0)), net);
  }
  return solid.build();
}

/** Boxes of fish, with ice on top. */
export function catchBoxes(): BufferGeometry {
  const solid = new Solid();
  [[0, 0, 0], [0, 0.34, 0], [0, 0, 0.7], [0, 0.34, 0.72], [0, 0.68, 0.36], [0.95, 0, 0.1], [0.95, 0.34, 0.1], [0.95, 0, 0.8]].forEach(([x, y, z], i) => {
    solid.add(bar(0.85, 0.32, 0.6).translate(x!, y! + 0.17, z!), finish.painted(i % 3 ? '#2f6f86' : '#c8752a', 0.35)).add(bar(0.74, 0.03, 0.5).translate(x!, y! + 0.33, z!), finish.painted('#c9d3d6', 0));
  });
  return solid.build();
}

/** Gives a fish what it needs to be joined with what `Solid` makes. */
function wet(fish: BufferGeometry): BufferGeometry {
  const { count } = fish.getAttribute('position');
  fish.deleteAttribute('uv');
  return fish.setAttribute('finish', new BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => (i % 3 ? 0 : 0.3)), 3));
}

/** The same boxes seen from close by: hollow, with ribs, handles, crushed ice and the catch. */
export function boxOfFish(): BufferGeometry {
  const solid = new Solid();
  const places = [[0, 0, 0], [0, 0.34, 0], [0, 0, 0.7], [0, 0.34, 0.72], [0, 0.68, 0.36], [0.95, 0, 0.1], [0.95, 0.34, 0.1], [0.95, 0, 0.8]] as const;
  places.forEach(([x, y, z], i) => {
    const put = (g: BufferGeometry) => g.translate(x, y, z);
    const plastic = finish.painted(i % 3 ? '#2f6f86' : '#c8752a', 0.4);
    const open = !places.some(([ox, oy, oz]) => oy > y && Math.abs(ox - x) < 0.5 && Math.abs(oz - z) < 0.5);
    solid.add(put(bar(0.83, 0.03, 0.58).translate(0, 0.03, 0)), plastic);
    for (const side of [-1, 1]) {
      solid.add(put(bar(0.83, 0.3, 0.022).translate(0, 0.17, side * 0.285)), plastic).add(put(bar(0.022, 0.3, 0.56).translate(side * 0.41, 0.17, 0)), plastic);
      // A rim, ribs, and a dark hole to hold on to in each end.
      solid.add(put(bar(0.87, 0.03, 0.045).translate(0, 0.32, side * 0.29)), plastic).add(put(bar(0.045, 0.03, 0.6).translate(side * 0.415, 0.32, 0)), plastic);
      for (const dx of [-0.3, -0.1, 0.1, 0.3]) solid.add(put(bar(0.022, 0.27, 0.014).translate(dx, 0.17, side * 0.302)), plastic);
      solid.add(put(bar(0.006, 0.045, 0.15).translate(side * 0.423, 0.25, 0)), finish.painted('#12181b', 0));
    }
    if (!open) return;
    const ice = { ...finish.painted('#d3dee2', 0), roughness: 0.25 };
    solid.add(put(bar(0.8, 0.02, 0.55).translate(0, 0.25, 0)), ice);
    for (let k = 0; k < 30; k += 1) {
      const [u, v] = [(k * 0.618) % 1, (k * 0.382 + 0.13) % 1];
      const size = 0.045 + ((k * 7) % 5) * 0.006;
      solid.add(put(bar(size, size * 0.7, size).rotateY(k * 1.3).rotateX(k * 0.7).translate((u - 0.5) * 0.74, 0.262, (v - 0.5) * 0.5)), ice);
    }
    for (let k = 0; k < 3; k += 1) solid.join(wet(put(landedCod().scale(0.56, 0.56, 0.56).rotateX(1.35).rotateY(k % 2 ? 0.12 : Math.PI - 0.1).translate(0.02 * (k % 2), 0.31, -0.15 + k * 0.15))));
  });
  return solid.build();
}

/** Orange buoys in a heap, on a rope. */
export function buoys(): BufferGeometry {
  const solid = new Solid();
  for (const [x, y, z, r, colour] of [[0, 0.32, 0, 0.32, '#d9531e'], [0.6, 0.28, 0.1, 0.28, '#e0a21f'], [0.2, 0.3, 0.6, 0.3, '#d9531e'], [0.3, 0.75, 0.25, 0.27, '#d9531e'], [-0.45, 0.25, 0.5, 0.25, '#dcdad0']] as const) {
    solid.add(turned([[-r, 0], [-r * 0.8, r * 0.6], [0, r], [r * 0.8, r * 0.6], [r * 1.25, r * 0.2], [r * 1.3, 0]], 9).translate(x, y, z), finish.painted(colour, 0.25));
  }
  return solid.build();
}

/** A car seen from the front along +z. */
function car(colour: string): BufferGeometry {
  const paint = { ...finish.painted(colour, 0.15), roughness: 0.3 };
  const solid = new Solid()
    .add(box(1.8, 0.62, 4.2, 0.12).translate(0, 0.66, 0), paint).add(box(1.56, 0.56, 2.2, 0.16).translate(0, 1.2, -0.25), finish.glass).add(box(1.5, 0.08, 1.7, 0.03).translate(0, 1.48, -0.28), paint);
  for (const x of [-0.82, 0.82]) for (const z of [-1.3, 1.3]) solid.add(rod([x - 0.1, 0.34, z], [x + 0.1, 0.34, z], 0.34, 12), finish.rubber).add(rod([x - 0.11, 0.34, z], [x + 0.11, 0.34, z], 0.18, 8), finish.steel);
  for (const x of [-0.6, 0.6]) solid.add(bar(0.34, 0.14, 0.05).translate(x, 0.75, 2.1), finish.painted('#fff3d0', 0)).add(bar(0.34, 0.12, 0.05).translate(x, 0.78, -2.1), finish.painted('#a31c12', 0));
  return solid.build();
}

/** A car seen from further away, with corners closer than `grid` made one. */
export function farCar(colour: string, grid: number): BufferGeometry {
  const light = simplify(car(colour), grid);
  // To be welded together with others that have an index.
  return light.setIndex(Array.from({ length: light.getAttribute('position').count }, (_, i) => i));
}

/** A forklift that carries a crate. It drives along +z. */
export function forklift(): BufferGeometry {
  const yellow = finish.painted('#cf8d14', 0.4);
  const solid = new Solid().add(box(1.2, 0.75, 1.9, 0.08).translate(0, 0.72, -0.2), yellow).add(box(1.15, 0.55, 0.55, 0.08).translate(0, 1.2, -0.95), yellow);
  for (const x of [-0.5, 0.5]) {
    solid.add(rod([x, 1.1, 0.55], [x, 2.15, 0.35], 0.035, 5), iron).add(rod([x, 1.4, -0.9], [x, 2.15, -0.8], 0.035, 5), iron);
    solid.add(bar(0.1, 2.5, 0.12).translate(x * 0.7, 1.35, 0.95), iron).add(bar(0.12, 0.06, 1.2).translate(x * 0.6, 0.42, 1.6), finish.steel);
    for (const [z, r] of [[0.55, 0.36], [-0.85, 0.29]] as const) solid.add(rod([x * 1.1 - 0.11, r, z], [x * 1.1 + 0.11, r, z], r, 12), finish.rubber);
  }
  solid.add(bar(1.15, 0.06, 1.4).translate(0, 2.17, -0.22), iron).add(box(1.2, 0.95, 1.1, 0.03).translate(0, 0.95, 1.65), wood);
  for (const y of [0.62, 0.95, 1.28]) solid.add(bar(1.24, 0.09, 1.14).translate(0, y, 1.65), finish.painted('#a5834f', 0.5));
  return mergeGeometries([solid.build(), torso('#d9661f').translate(0, 0.32, -0.3)]);
}

const [RED, WHITE, BLUE] = ['#b3202c', '#e9e7e0', '#1d3263'].map((colour) => ({ ...finish.painted(colour, 0), roughness: 0.95 })) as [Finish, Finish, Finish];
/** A Norwegian flag that blows towards +x from its pole, 22 to 16. The pole stands on y = 0. */
export function flag(high: number, wide = 3): BufferGeometry {
  const solid = new Solid().add(rod([0, 0, 0], [0, high, 0], 0.07, 8), finish.painted('#e8e6de', 0.1)).add(turned([[-0.1, 0], [0, 0.13], [0.1, 0]], 8).translate(0, high + 0.08, 0), finish.bronze);
  const unit = wide / 22;
  const [xs, ys] = [[0, 6, 7, 9, 10, 16, 22], [0, 6, 7, 9, 10, 16]];
  for (let i = 0; i < xs.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const colour = i === 2 || j === 2 ? BLUE : i === 1 || i === 3 || j === 1 || j === 3 ? WHITE : RED;
      for (const side of [1, -1]) {
        solid.add(skin((u, v, out) => {
          const x = xs[i]! + (xs[i + 1]! - xs[i]!) * u;
          const y = ys[j]! + (ys[j + 1]! - ys[j]!) * (side === 1 ? v : 1 - v);
          out.set(0.08 + x * unit, high - 0.2 - (16 - y) * unit - x * x * unit * 0.008, Math.sin(x * 0.42) * x * unit * 0.07 + side * 0.006);
        }, i > 3 ? 4 : 1, 1), colour);
      }
    }
  }
  return solid.build();
}

/** Small bulbs on a wire that hangs between two points. */
export function festoon(solid: Solid, into: Lamp[], from: Point, to: Point, sag = 0.9, apart = 1.5): void {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const at = (t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), from[2] + (to[2] - from[2]) * t];
  solid.add(cable(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.018, 16, 3), iron);
  const count = Math.max(2, Math.round(long / apart));
  for (let i = 1; i < count; i += 1) {
    const [x, y, z] = at(i / count);
    into.push({ at: [x, y - 0.12, z], colour: '#ffc27a' });
  }
}

/** A small boat for one family: with a mast, or with a wheelhouse. x is forwards, and the sea is at y = 0. */
export function yacht(long: number, colour: string, sails: boolean): BufferGeometry {
  const [paint, deck, white] = [{ ...finish.painted(colour, 0.12), roughness: 0.3 }, finish.painted('#a88f68', 0.35), finish.painted('#e4e2da', 0.12)];
  const half = long * 0.165;
  const wide = (u: number): number => half * Math.min(1, (0.72 + u * 1.2)) * (1 - Math.max(0, (u - 0.45) / 0.55) ** 2.2);
  const high = (u: number): number => 0.75 + 0.42 * u * u;
  const solid = new Solid();
  for (const side of [1, -1]) {
    solid.add(skin((u, v, out) => {
      const f = side === 1 ? v : 1 - v;
      out.set((u - 0.5) * long + 0.25 * f * u, -0.5 + (high(u) + 0.5) * f, side * wide(u) * (0.45 + 0.55 * Math.sqrt(f)));
    }, 10, 4), paint);
  }
  solid.add(skin((u, v, out) => out.set((u - 0.5) * long, high(u) - 0.08, (v * 2 - 1) * wide(u) * 0.97), 10, 1), deck);
  solid.add(skin((u, v, out) => out.set(-long / 2, -0.5 + (high(0) + 0.5) * v, (u * 2 - 1) * wide(0) * (0.45 + 0.55 * Math.sqrt(v))), 4, 3).rotateY(0), paint);
  solid.add(box(long * 0.4, 0.5, half * 1.15, 0.1).translate(long * 0.06, 1, 0), white);
  for (const side of [1, -1]) solid.add(bar(long * 0.28, 0.17, long * 0.02).translate(long * 0.06, 1.06, side * half * 0.58), finish.glass);
  if (sails) {
    const top = long * 1.22;
    solid.add(rod([long * 0.1, 0.8, 0], [long * 0.1, top, 0], 0.055, 6), white).add(rod([long * 0.1, 1.75, 0], [-long * 0.36, 1.65, 0], 0.13, 7), finish.painted('#2b4a66', 0.1));
    for (const to of [[long * 0.49, 1.1, 0], [-long * 0.48, 0.8, 0], [long * 0.06, 0.8, half * 0.9], [long * 0.06, 0.8, -half * 0.9]] as const) solid.add(rod([long * 0.1, top - 0.1, 0], to, 0.012, 3), iron);
  } else {
    solid.add(box(long * 0.22, 1.05, half * 1.05, 0.09).translate(0, 1.7, 0), white).add(box(long * 0.24, 0.5, half * 1.16, 0.05).translate(0, 1.85, 0), finish.glass).add(box(long * 0.27, 0.09, half * 1.25, 0.03).translate(0, 2.26, 0), white);
  }
  return solid.build();
}

/** A low planter with heather. */
export function planter(): BufferGeometry {
  const solid = new Solid().add(box(1.9, 0.5, 0.6, 0.03).translate(0, 0.25, 0), wood).add(bar(1.8, 0.05, 0.5).translate(0, 0.5, 0), { ...finish.painted('#33281e', 0.4), roughness: 1 });
  for (let i = 0; i < 24; i += 1) {
    const [x, z, high] = [-0.84 + (i % 12) * 0.153, -0.17 + (i % 3) * 0.17, 0.2 + ((i * 7) % 5) * 0.035];
    solid.add(turned([[0, 0.02], [high * 0.55, 0.08], [high, 0]], 4).rotateZ(((i % 5) - 2) * 0.09).translate(x, 0.5, z), { ...finish.painted(i % 4 ? ['#7c3f66', '#96567c', '#6b3a5e'][i % 3]! : '#4c5a34', 0.1), roughness: 1 });
  }
  return solid.build();
}

/** A gull at rest, looking along +z. */
export const restingGull = (): BufferGeometry => {
  const [white, grey, yellow] = [finish.painted('#e9e8e2', 0), finish.painted('#8d979c', 0), finish.painted('#d9a02b', 0)];
  return new Solid().add(turned([[-0.24, 0.01], [-0.1, 0.085], [0.06, 0.1], [0.17, 0.05], [0.2, 0]], 9).rotateX(Math.PI / 2 - 0.35).translate(0, 0.24, 0), white)
    .add(turned([[-0.075, 0], [-0.04, 0.055], [0.02, 0.062], [0.07, 0]], 9).translate(0, 0.42, 0.13), white).add(turned([[0, 0.02], [0.09, 0]], 5).rotateX(Math.PI / 2 + 0.2).translate(0, 0.42, 0.18), yellow)
    .add(bar(0.21, 0.05, 0.3).rotateX(0.3).translate(0, 0.3, -0.05), grey).add(bar(0.05, 0.03, 0.2).rotateX(0.3).translate(0, 0.24, -0.27), iron)
    .add(rod([-0.04, 0, 0], [-0.04, 0.18, 0], 0.01, 4), yellow).add(rod([0.04, 0, 0], [0.04, 0.18, 0], 0.01, 4), yellow).build();
};

/** A cat that sits and looks along +z. */
export const cat = (): BufferGeometry => {
  const fur = { ...finish.painted('#b0672c', 0.3), roughness: 1 };
  const solid = new Solid().add(turned([[0, 0.12], [0.08, 0.14], [0.24, 0.09], [0.33, 0.055], [0.34, 0]], 9).scale(0.9, 1, 1.15), fur).add(turned([[-0.075, 0], [-0.03, 0.075], [0.03, 0.078], [0.075, 0]], 9).translate(0, 0.39, 0.05), fur)
    .add(cable([[0.06, 0.03, -0.12], [0.2, 0.03, -0.08], [0.24, 0.04, 0.08], [0.16, 0.04, 0.17]], 0.022, 10, 5), fur).add(bar(0.05, 0.03, 0.03).translate(0, 0.375, 0.125), finish.painted('#e6ddd0', 0));
  for (const x of [-0.045, 0.045]) solid.add(turned([[0, 0.028], [0.06, 0]], 4).translate(x, 0.44, 0.04), fur).add(rod([x, 0, 0.1], [x, 0.22, 0.09], 0.025, 5), fur);
  return solid.build();
};

/** A bicycle on its stand, along x. */
export function bicycle(colour: string): BufferGeometry {
  const [paint, tyre] = [finish.painted(colour, 0.25), finish.rubber];
  const ring = (x: number) => turned([[-0.02, 0.31], [-0.02, 0.35], [0.02, 0.35], [0.02, 0.31], [-0.02, 0.31]], 18).rotateX(Math.PI / 2).translate(x, 0.35, 0);
  const solid = new Solid().add(ring(-0.52), tyre).add(ring(0.52), tyre);
  const parts: readonly [Point, Point][] = [[[-0.52, 0.35, 0], [-0.08, 0.32, 0]], [[-0.52, 0.35, 0], [-0.18, 0.82, 0]], [[-0.08, 0.32, 0], [-0.22, 0.95, 0]], [[-0.08, 0.32, 0], [0.34, 0.8, 0]], [[-0.18, 0.82, 0], [0.33, 0.86, 0]], [[0.52, 0.35, 0], [0.3, 1.02, 0]]];
  for (const [from, to] of parts) solid.add(rod(from, to, 0.02, 5), paint);
  for (const x of [-0.52, 0.52]) for (let i = 0; i < 4; i += 1) solid.add(rod([x - Math.cos(i * 0.785) * 0.32, 0.35 - Math.sin(i * 0.785) * 0.32, 0], [x + Math.cos(i * 0.785) * 0.32, 0.35 + Math.sin(i * 0.785) * 0.32, 0], 0.005, 3), finish.steel);
  return solid.add(rod([0.27, 1.04, -0.27], [0.27, 1.04, 0.27], 0.016, 5), finish.steel).add(box(0.26, 0.07, 0.14, 0.03).translate(-0.24, 0.98, 0), tyre).add(rod([-0.1, 0.32, 0], [-0.16, 0, 0.18], 0.012, 4), finish.steel).build();
}
