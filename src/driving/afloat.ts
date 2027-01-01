import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, placed, Solid } from '../three';
import type { Finish, Point } from '../three';
import type { Lamp } from '../three/harbour/Lamps';
import { bench, farCar, flag, yacht } from '../three/island/things';
import { bar, box, cable, rod, skin, turned } from '../three/shapes';
import { Panes, raise } from '../three/shore/houses';
import { birch, fir } from '../three/shore/plants';
import type { Site } from '../three/shore/sites';
import { cabinRock, topOf } from './models';
import { BUOYS, CABIN, FARM } from './world';

/** What floats or is built out in the fjord. x is forwards, and the sea is at y = 0. */

const iron = finish.painted('#2a3134', 0.3);
const white = finish.painted('#e4e2da', 0.25);

const DECK = 1.7;
/** A double-ended car ferry, 34 m long. It is the same at both ends, so it never turns round. */
export function ferry(): { solid: BufferGeometry; panes: BufferGeometry; lamps: readonly Lamp[] } {
  const [navy, red, deck] = [finish.painted('#1d3a52', 0.35), finish.painted('#7a2419', 0.5), finish.painted('#48524f', 0.7)];
  const [solid, panes] = [new Solid(), new Panes()];
  const [half, wide] = [17, 4.7];
  const beam = (u: number): number => wide * (1 - Math.abs(2 * u - 1) ** 5 * 0.42);
  const side = (from: number, to: number, paint: Finish) => {
    for (const way of [1, -1]) {
      solid.add(skin((u, v, out) => {
        const f = way > 0 ? v : 1 - v;
        const y = from + (to - from) * f;
        out.set((2 * u - 1) * (half - Math.max(0, 1.6 - y) * 0.9), y, way * beam(u) * (0.72 + 0.28 * Math.min(1, (y + 1.6) / 2.2)));
      }, 18, 2), paint);
    }
  };
  side(-1.6, 0.1, red);
  side(0.1, DECK + 0.05, navy);
  side(DECK + 0.05, DECK + 0.2, white);
  solid.add(skin((u, v, out) => out.set((2 * u - 1) * half, DECK, (1 - 2 * v) * beam(u)), 18, 1), deck);
  for (const end of [1, -1]) {
    // The ends, with a ramp that is lifted.
    solid.add(skin((u, v, out) => out.set(end * (half - Math.max(0, 1.6 - (-1.6 + v * 3.3)) * 0.9), -1.6 + v * 3.3, end * (1 - 2 * u) * wide * 0.58), 3, 3), navy);
    solid.add(bar(0.18, 2.3, 4.6).rotateZ(-end * 0.5).translate(end * (half + 0.1), DECK + 0.9, 0), finish.painted('#c08a2c', 0.5));
  }
  // The walls along the car deck, open in the middle, and the deck above it.
  for (const way of [1, -1]) {
    solid.add(bar(25, 1.15, 0.12).translate(0, DECK + 0.6, way * (wide - 0.12)), white);
    for (let x = -10; x <= 10; x += 4) solid.add(bar(0.35, 3.5, 0.3).translate(x, DECK + 1.75, way * (wide - 0.25)), white);
    solid.add(bar(21, 0.9, 0.1).translate(0, DECK + 3.5, way * (wide - 0.08)), navy);
    solid.add(rod([-10.4, DECK + 4.95, way * (wide - 0.1)], [10.4, DECK + 4.95, way * (wide - 0.1)], 0.035, 5), white);
    for (let x = -10.4; x <= 10.5; x += 2.6) solid.add(rod([x, DECK + 3.9, way * (wide - 0.1)], [x, DECK + 4.95, way * (wide - 0.1)], 0.03, 4), white);
    for (const x of [-7, 7]) solid.add(rod([x - 1.1, DECK + 4.3, way * 3.9], [x + 1.1, DECK + 4.3, way * 3.9], 0.32, 9), finish.painted('#d9531e', 0.2));
  }
  solid.add(bar(21.4, 0.2, wide * 2).translate(0, DECK + 3.85, 0), white);
  // The saloon, and the wheelhouse on top that sees both ways.
  solid.add(box(12, 2.3, 6.6, 0.12).translate(0, DECK + 5.1, 0), white).add(bar(12.5, 0.12, 7.1).translate(0, DECK + 6.3, 0), navy);
  solid.add(box(4.6, 2.1, 5.2, 0.12).translate(0, DECK + 7.4, 0), white).add(bar(5.2, 0.14, 5.9).translate(0, DECK + 8.5, 0), navy);
  solid.add(turned([[0, 0.55], [1.7, 0.46], [1.75, 0]], 12).translate(-4.4, DECK + 6.3, 1.9), navy).add(turned([[0, 0.55], [1.7, 0.46], [1.75, 0]], 12).translate(4.4, DECK + 6.3, -1.9), navy);
  solid.add(rod([0, DECK + 8.5, 0], [0, DECK + 11.2, 0], 0.07, 6), white).add(bar(0.12, 0.12, 1.7).translate(0, DECK + 9.6, 0), white);
  // The panes are so far out from the walls that they do not flicker when seen from across the fjord.
  for (const way of [1, -1]) {
    const pane = (x: number, y: number, z: number, w: number, h: number, light: number) => {
      const s = way;
      panes.shine([[x - (s * w) / 2, y - h / 2, z * s], [x + (s * w) / 2, y - h / 2, z * s], [x + (s * w) / 2, y + h / 2, z * s], [x - (s * w) / 2, y + h / 2, z * s]], light);
    };
    for (let i = 0; i < 7; i += 1) pane(-4.8 + i * 1.6, DECK + 5.25, 3.42, 1.15, 0.95, 1.05 + (i % 3) * 0.12);
    for (let i = 0; i < 3; i += 1) pane(-1.4 + i * 1.4, DECK + 7.7, 2.72, 1.15, 0.85, 0.5);
    // Seen from ahead.
    const front = (x: number, y: number, z: number, w: number, h: number, light: number) => panes.shine([[x * way, y - h / 2, z + (way * w) / 2], [x * way, y - h / 2, z - (way * w) / 2], [x * way, y + h / 2, z - (way * w) / 2], [x * way, y + h / 2, z + (way * w) / 2]], light);
    for (const z of [-2, -0.7, 0.7, 2]) front(2.42, DECK + 7.7, z, 1.1, 0.9, 0.5);
    for (const z of [-2.2, 0, 2.2]) front(6.12, DECK + 5.25, z, 1.5, 0.95, 1.1);
  }
  // Cars on their way over.
  const cars = [['#8e2f22', -9, 1.4], ['#c9c8c0', -3.6, 1.6], ['#2b4a66', 2, 1.4], ['#5d6b64', 8, 1.5], ['#b9862c', -6, -1.5], ['#3a3f42', 5, -1.5]] as const;
  const lamps: Lamp[] = [{ at: [0, DECK + 11.3, 0], colour: '#fff0d2' }, { at: [0, DECK + 9, 3], colour: '#58d68a' }, { at: [0, DECK + 9, -3], colour: '#e8452c' }];
  for (const x of [-9, -3, 3, 9]) for (const z of [-3.9, 3.9]) lamps.push({ at: [x, DECK + 3.4, z], colour: '#ffd9a0' });
  return { solid: mergeGeometries([solid.build(), ...cars.map(([colour, x, z]) => farCar(colour, 0.16).rotateY(Math.PI / 2).translate(x, DECK, z))]), panes: panes.build(), lamps };
}

/** Rings with nets, seen above and below the sea, and the house on its barge. */
export function fishFarm(): { solid: BufferGeometry; panes: BufferGeometry; lamps: readonly Lamp[] } {
  const [solid, panes, lamps] = [new Solid(), new Panes(), [] as Lamp[]];
  const [pipe, net] = [finish.painted('#14181a', 0.3), { ...finish.painted('#2b3a34', 0.2), roughness: 1 }];
  const ring = (radius: number, y: number, thick: number, sides: number) => cable(Array.from({ length: 25 }, (_, i): Point => [Math.cos((i / 24) * Math.PI * 2) * radius, y, Math.sin((i / 24) * Math.PI * 2) * radius]), thick, 30, sides);
  for (const { x, z, radius } of FARM.rings) {
    const put = (g: BufferGeometry) => g.translate(x, 0, z);
    solid.add(put(ring(radius - 0.2, 0.12, 0.26, 5)), pipe).add(put(ring(radius - 0.95, 0.12, 0.26, 5)), pipe).add(put(ring(radius - 0.95, 1.15, 0.05, 3)), pipe);
    for (let i = 0; i < 12; i += 1) {
      const [cos, sin] = [Math.cos((i / 12) * Math.PI * 2), Math.sin((i / 12) * Math.PI * 2)];
      solid.add(put(rod([cos * (radius - 0.95), 0.1, sin * (radius - 0.95)], [cos * (radius - 0.95), 1.15, sin * (radius - 0.95)], 0.06, 3)), pipe);
      // The net over the ring that keeps the gulls out hangs from its middle.
      solid.add(put(rod([cos * (radius - 0.95), 1.15, sin * (radius - 0.95)], [cos * 0.4, 1.9, sin * 0.4], 0.018, 3)), net);
    }
    solid.add(put(rod([0, -0.4, 0], [0, 2, 0], 0.1, 6)), finish.painted('#d9531e', 0.2));
    // Below the sea it narrows to a weight.
    solid.add(put(turned([[-9, 0.4], [-7, radius - 1.4], [-0.1, radius - 1]], 20)), net);
    // A feed pipe to the barge.
    solid.add(cable([[x + radius * 0.6, 0.12, z], [(x + FARM.house.x) / 2 + 4, 0.05, z * 0.6 + 12], [FARM.house.x - 4, 0.3, FARM.house.z]], 0.09, 14, 4), pipe);
  }
  const { x, z, turn, long, wide } = FARM.house;
  const own = new Solid().add(box(long, 1.9, wide, 0.1).translate(0, 0.15, 0), finish.painted('#33454a', 0.6)).add(bar(long + 0.1, 0.25, wide + 0.1).translate(0, 0.95, 0), finish.painted('#c08a2c', 0.4));
  own.add(turned([[0, 1.35], [4.6, 1.35], [5.6, 0.3], [5.7, 0]], 16).translate(-4.4, 1.1, -1.6), finish.painted('#b9bfbd', 0.4)).add(turned([[0, 1.35], [4.6, 1.35], [5.6, 0.3], [5.7, 0]], 16).translate(-4.4, 1.1, 1.8), finish.painted('#b9bfbd', 0.4));
  own.add(rod([6.2, 1, 3.2], [6.2, 6.4, 3.2], 0.09, 6), white);
  solid.join(own.build().rotateY(turn).translate(x, 0, z));
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const at = (a: number, b: number): readonly [number, number] => [x + a * cos + b * sin, z - a * sin + b * cos];
  const [hx, hz] = at(2.4, 0);
  raise(solid, panes, { kind: 'house', x: hx, z: hz, y: 1.1, foot: 1, turn, wide: 7, deep: 6, high: 3, gable: false, colour: '#8e2f22', roof: '#33363a', open: true, seed: 0.35 });
  const [lx, lz] = at(6.2, 3.2);
  lamps.push({ at: [lx, 6.5, lz], colour: '#ffd9a0' }, ...FARM.rings.map((one): Lamp => ({ at: [one.x, 2.2, one.z], colour: '#ffb347' })));
  return { solid: solid.build(), panes: panes.build(), lamps };
}

/** Lamps on floats: green ones with a point, red ones with a flat top, as on every sea chart here. */
export function buoys(): { solid: BufferGeometry; lamps: readonly Lamp[] } {
  const solid = new Solid();
  for (const { x, z, green } of BUOYS) {
    const paint = finish.painted(green ? '#1d6b45' : '#a32c1f', 0.4);
    const put = (g: BufferGeometry) => g.translate(x, 0, z);
    solid.add(put(turned([[-0.8, 0.5], [-0.5, 1], [0.45, 1], [0.6, 0.8], [0.6, 0]], 16)), paint);
    for (let i = 0; i < 4; i += 1) solid.add(put(rod([Math.cos(i * 1.571) * 0.7, 0.5, Math.sin(i * 1.571) * 0.7], [Math.cos(i * 1.571) * 0.16, 3, Math.sin(i * 1.571) * 0.16], 0.05, 5)), paint);
    solid.add(put(turned(green ? [[2.1, 0.42], [3, 0.03], [3, 0]] : [[2.1, 0.36], [2.9, 0.36], [2.9, 0]], 12)), paint).add(put(turned([[3, 0.12], [3.3, 0.12], [3.35, 0]], 8)), iron);
  }
  return { solid: solid.build(), lamps: BUOYS.map(({ x, z, green }) => ({ at: [x, 3.4, z], colour: green ? '#4be08a' : '#ff4a30' })) };
}

/** The islet with a cabin where nobody seems to be at home. `panes` are its windows. */
export function islet(): { solid: BufferGeometry; panes: BufferGeometry } {
  const { x, z, turn, jetty } = CABIN;
  const [solid, panes] = [new Solid(), new Panes()];
  const rock = cabinRock();
  const [midX, midZ] = [x, 110];
  const high = (atX: number, atZ: number): number => topOf(rock, atX - midX, atZ - midZ, 1.4);
  const floor = Math.max(...[[0, 0], [3.5, 2.5], [-3.5, 2.5], [3.5, -2.5], [-3.5, -2.5]].map(([dx, dz]) => high(x + dx!, z + dz!))) + 0.15;
  const cabin: Site = { kind: 'house', x, z, y: floor, foot: 0.8, turn, wide: 8.4, deep: 6.2, high: 2.9, gable: false, colour: '#84291d', roof: '#4b5a34', open: true, home: true, seed: 0.42 };
  raise(solid, panes, cabin);
  const wood = finish.timber;
  // The jetty out from the front of the cabin, with a boat.
  const [dx, dz] = [jetty.x - x, jetty.z - z];
  const long = Math.hypot(dx, dz);
  const way = Math.atan2(-dz, dx);
  const [ux, uz] = [dx / long, dz / long];
  solid.add(bar(8, 0.14, 1.7).rotateY(way).translate(x + ux * (long - 2), 0.85, z + uz * (long - 2)), wood);
  for (const far of [-5, -2, 1.4]) for (const aside of [-0.75, 0.75]) solid.add(rod([x + ux * (long + far) - uz * aside, -3, z + uz * (long + far) + ux * aside], [x + ux * (long + far) - uz * aside, 1.5, z + uz * (long + far) + ux * aside], 0.1, 6), wood);
  // Steps from the jetty to the door.
  for (let i = 0; i < 7; i += 1) {
    const f = 4.6 + i * 0.95;
    solid.add(bar(0.6, 0.12, 1.3).rotateY(way).translate(x + ux * f, Math.max(0.9, high(x + ux * f, z + uz * f) + 0.06), z + uz * f), wood);
  }
  const trees = [[-7.5, -3, 5.4], [-6, 3.5, 6.6], [-3, -7.2, 7.2], [3, -7.5, 4.8]] as const;
  return {
    solid: mergeGeometries([
      solid.build(),
      placed(rock, [midX, 0, midZ]),
      ...trees.map(([a, b, tall], i) => (i === 1 ? birch(tall, 'islet') : fir(tall)).translate(x + a, high(x + a, z + b) - 0.2, z + b)),
      flag(6.4, 2).translate(x + 1.5, high(x + 1.5, z + 7) - 0.2, z + 7),
      bench().rotateY(turn).translate(x + ux * 5 + uz * 3, high(x + ux * 5 + uz * 3, z + uz * 5 - ux * 3), z + uz * 5 - ux * 3),
      yacht(5.2, '#e4e2da', false).scale(0.85, 0.85, 0.85).rotateY(way).translate(jetty.x - uz * 1.9, 0, jetty.z + ux * 1.9),
    ]),
    panes: panes.build(),
  };
}

/** A harbour porpoise, 1.7 m long, dark above and pale below. x is forwards. */
export function porpoise(): BufferGeometry {
  const [dark, pale] = [{ ...finish.painted('#2b3339', 0), roughness: 0.22 }, { ...finish.painted('#8d9598', 0), roughness: 0.25 }];
  const solid = new Solid().add(turned([[-0.85, 0.02], [-0.55, 0.09], [-0.1, 0.2], [0.35, 0.2], [0.62, 0.14], [0.78, 0.07], [0.82, 0]], 12).rotateZ(-Math.PI / 2), dark);
  solid.add(turned([[-0.4, 0.02], [0, 0.17], [0.4, 0.16], [0.7, 0.05], [0.72, 0]], 10).rotateZ(-Math.PI / 2).translate(0.02, -0.045, 0), pale);
  for (const side of [1, -1]) {
    // The fin on its back, the flukes, and the flippers.
    solid.add(skin((u, v, out) => out.set(0.12 - u * 0.34 * (1 - v * 0.3) - v * 0.14, 0.17 + v * 0.17, side * 0.02 * (1 - v)), 2, 2), dark);
    solid.add(skin((u, v, out) => out.set(-0.8 - u * 0.16 - v * 0.13, 0, side * v * 0.27), 1, 2), dark).add(skin((u, v, out) => out.set(-0.8 - (1 - u) * 0.16 - v * 0.13, -0.004, side * v * 0.27), 1, 2), dark);
    solid.add(rod([0.36, -0.08, side * 0.14], [0.2, -0.2, side * 0.3], 0.035, 5), dark);
  }
  return solid.build();
}

/** A salmon, 80 cm long. x is forwards. */
export function salmon(): BufferGeometry {
  const silver = { ...finish.painted('#aeb9bd', 0), roughness: 0.25, metalness: 0.35 };
  return new Solid().add(turned([[-0.36, 0.02], [-0.1, 0.09], [0.14, 0.095], [0.34, 0.03], [0.36, 0]], 9).rotateZ(-Math.PI / 2).scale(1, 1.15, 0.7), silver)
    .add(bar(0.12, 0.2, 0.012).translate(-0.4, 0, 0), finish.painted('#4a5a60', 0)).build();
}
