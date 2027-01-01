import { BufferAttribute } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Lamp } from '../harbour/Lamps';
import { QUAY } from '../harbour/places';
import { bar, box, propeller, rod, skin, turned } from '../shapes';
import type { Point } from '../shapes';
import { Panes, raise } from '../shore/houses';
import { birch, fir } from '../shore/plants';
import { finish, Solid } from '../solid';
import { BIRCHES, CABINS, FIRS, FLAG, GREENHOUSE, knollAt, KNOLL_AREA, MARINA, QUARTER, TOWER } from './places';
import { tilingNoise } from '../textures';
import { HAIR, standing } from '../life/people';
import { bench, farCar, festoon, flag, streetLamp, yacht } from './things';

/** The harbour quarter behind the yard, the marina, and the hill at the end of the island. Seen on a trip and from the Workshop. */

export interface Built {
  /** For `Surface`. */
  solid: BufferGeometry;
  /** Too small to be missed in the mirror of the sea. Also for `Surface`. */
  small: BufferGeometry;
  /** Shines by itself. */
  panes: BufferGeometry;
  lamps: readonly Lamp[];
  bulbs: readonly Lamp[];
}

const stone = { ...finish.painted('#8b8a84', 0.3), roughness: 0.95 };
const grass = { ...finish.painted('#586a34', 0.45), roughness: 1 };
const gravel = { ...finish.painted('#a8997c', 0.4), roughness: 1 };
const iron = finish.painted('#2a3134', 0.3);
const wood = finish.timber;
const lampAt = (x: number, y: number, z: number): Lamp => ({ at: [x, y, z], colour: '#ffbf78' });

function square(small: BufferGeometry[], solid: Solid, lamps: Lamp[], bulbs: Lamp[]): void {
  const floor = QUAY;
  // Four lawns around the old ship's propeller.
  solid.add(bar(46, 0.06, 24).translate(42, floor + 0.03, 56), gravel);
  for (const x of [30, 54]) for (const z of [49.6, 62.4]) solid.add(box(19, 0.34, 9.2, 0.05).translate(x, floor + 0.15, z), stone).add(bar(18.4, 0.1, 8.6).translate(x, floor + 0.32, z), grass);
  solid.add(turned([[0, 3.2], [0.45, 3.2], [0.45, 2.7], [0.5, 2.6], [0.5, 1.5], [1.6, 1.2], [1.7, 0]], 24).translate(42, floor, 56), stone);
  solid.add(propeller(4, 1.9, 0.4, 0.5).rotateY(Math.PI / 2).translate(42, floor + 3.6, 56), finish.bronze).add(rod([42, floor + 1.5, 56], [42, floor + 3.6, 56], 0.2, 10), finish.darkSteel);
  for (const [x, z, tall] of BIRCHES) small.push(birch(tall, `${x} ${z}`).translate(x, floor + 0.3, z));
  for (const [x, z, turn] of [[37.6, 53.4, Math.PI], [46.4, 53.4, Math.PI], [37.6, 58.6, 0], [46.4, 58.6, 0], [27, 56.8, 0], [57, 55.2, Math.PI]] as const) small.push(bench().rotateY(turn).translate(x, floor + 0.06, z));
  for (const [x, z] of [[20, 45], [42, 45], [64, 45], [20, 67.5], [42, 67.5], [64, 67.5]] as const) {
    small.push(streetLamp().translate(x, floor, z));
    lamps.push(lampAt(x, floor + 3.9, z));
  }
  for (const [a, b] of [[[20, 45], [42, 45]], [[42, 45], [64, 45]], [[20, 67.5], [42, 67.5]], [[42, 67.5], [64, 67.5]], [[42, 45], [42, 67.5]]] as const) festoon(solid, bulbs, [a[0], floor + 4, a[1]], [b[0], floor + 4, b[1]], 0.7, 1.7);
  [['#8e2f22', 26], ['#c9c8c0', 29], ['#2b4a66', 38], ['#5d6b64', 52], ['#b9862c', 55]].forEach(([colour, x], i) => small.push(farCar(colour as string, 0.1).rotateY(i % 2 ? 0.05 : Math.PI).translate(x as number, floor, 41)));
}

function buildings(small: BufferGeometry[], solid: Solid, panes: Panes, bulbs: Lamp[]): void {
  const floor = QUAY;
  for (const site of QUARTER) raise(solid, panes, site);
  // The clock tower, with a face on every side.
  const { x, z, half, high, top } = TOWER;
  const brick = finish.painted('#8d4a35', 0.35);
  const white = finish.painted('#e6e4dc', 0.15);
  solid.add(bar(half * 2, high, half * 2).translate(x, floor + high / 2, z), brick);
  for (const y of [5, 13.4, high]) solid.add(box(half * 2 + 0.5, 0.35, half * 2 + 0.5, 0.05).translate(x, floor + y, z), white);
  solid.add(turned([[high + 0.15, half * 1.5], [top - 1.2, 0.35], [top, 0]], 4).rotateY(Math.PI / 4).translate(x, floor, z), finish.painted('#4c6f62', 0.4));
  for (let i = 0; i < 4; i += 1) {
    const put = (g: BufferGeometry) => g.rotateY((i * Math.PI) / 2).translate(x, floor + 16.2, z);
    solid.add(put(turned([[0, 1.72], [0.12, 1.72], [0.12, 1.45]], 28).rotateX(Math.PI / 2).translate(0, 0, half)), white);
    solid.add(put(turned([[0, 1.5], [0.06, 1.5], [0.06, 0]], 28).rotateX(Math.PI / 2).translate(0, 0, half)), { ...finish.painted('#fff3d6', 0), roughness: 1 });
    // Ten minutes to six.
    solid.add(put(bar(0.13, 1.25, 0.05).translate(0, 0.55, 0).rotateZ((60 * Math.PI) / 180).translate(0, 0, half + 0.12)), iron);
    solid.add(put(bar(0.17, 0.9, 0.05).translate(0, 0.38, 0).rotateZ((185 * Math.PI) / 180).translate(0, 0, half + 0.16)), iron);
    const slit = (y: number) => {
      const [sin, cos] = [Math.sin((i * Math.PI) / 2), Math.cos((i * Math.PI) / 2)];
      const at = (u: number, v: number): Point => [x + u * cos + (half + 0.1) * sin, floor + y + v, z - u * sin + (half + 0.1) * cos];
      panes.shine([at(-0.45, -1), at(0.45, -1), at(0.45, 1), at(-0.45, 1)], 1.5);
    };
    slit(8);
    slit(11);
  }
  // The café has an awning, and tables outside under strings of lights.
  const front = 79.5;
  for (let i = 0; i < 9; i += 1) solid.add(bar(1.22, 0.05, 2.4).rotateX(0.32).translate(42.5 + (i - 4) * 1.22, floor + 3.0, front + 1), finish.painted(i % 2 ? '#e4e2da' : '#9c2f22', 0.1));
  for (const [tx, tz] of [[37.6, 83], [41, 84.2], [44.2, 83], [47.6, 84.2]] as const) {
    solid.add(turned([[0, 0.32], [0.04, 0.3], [0.05, 0.04], [0.72, 0.04], [0.73, 0.5], [0.77, 0.5], [0.77, 0]], 14).translate(tx, floor, tz), wood);
    for (const side of [-1, 1]) solid.add(box(0.42, 0.05, 0.42, 0.01).translate(tx + side * 0.85, floor + 0.46, tz), wood).add(bar(0.05, 0.5, 0.4).translate(tx + side * 1.05, floor + 0.68, tz), wood).add(bar(0.36, 0.44, 0.36).translate(tx + side * 0.85, floor + 0.22, tz), iron);
  }
  for (const px of [35, 50]) {
    solid.add(rod([px, floor, 86], [px, floor + 4, 86], 0.06, 6), iron);
    festoon(solid, bulbs, [px, floor + 4, 86], [42.5, floor + 4.6, front], 0.5, 1.3);
  }
  festoon(solid, bulbs, [35, floor + 4, 86], [50, floor + 4, 86], 0.8, 1.3);
  small.push(standing('#6b3d63', false, HAIR).rotateY(0.4).translate(39.4, floor, 82.2), standing('#2f5f7c', false, HAIR).rotateY(-2.4).translate(39.9, floor, 83.2), standing('#d9661f', true).translate(58, floor, 84.5), standing('#c49a3c', false, HAIR).rotateY(2.8).translate(46, floor, 81.5), standing('#3d6b4e', false, HAIR).rotateY(1.2).translate(33.4, floor, 56.2));
  // The greenhouse shines all by itself.
  const { x: gx, z: gz, wide, deep, high: tall } = GREENHOUSE;
  solid.add(box(wide + 0.3, 0.7, deep + 0.3, 0.04).translate(gx, floor + 0.35, gz), stone);
  const [w, d, eaves] = [wide / 2, deep / 2, 3.2];
  for (let i = 0; i <= 6; i += 1) {
    const at = gz - d + (deep * i) / 6;
    for (const side of [-1, 1]) solid.add(bar(0.09, eaves - 0.6, 0.09).translate(gx + side * w, floor + (eaves + 0.6) / 2, at), white).add(rod([gx + side * w, floor + eaves, at], [gx, floor + tall, at], 0.05, 4), white);
  }
  solid.add(rod([gx, floor + tall, gz - d], [gx, floor + tall, gz + d], 0.07, 5), white);
  for (const side of [-1, 1]) {
    solid.add(rod([gx + side * w, floor + eaves, gz - d], [gx + side * w, floor + eaves, gz + d], 0.06, 5), white);
    for (let i = 0; i < 6; i += 1) {
      const [a, b] = [gz - d + (deep * (i + (side === 1 ? 1 : 0))) / 6, gz - d + (deep * (i + (side === 1 ? 0 : 1))) / 6];
      const [out, low, up] = [gx + side * (w - 0.03), floor + 0.7, floor + eaves];
      panes.shine([[out, low, a], [out, low, b], [out, up, b], [out, up, a]], 0.72 + 0.14 * ((i * 7) % 3), true);
      panes.shine([[out, up, a], [out, up, b], [gx, floor + tall - 0.04, b], [gx, floor + tall - 0.04, a]], 0.5 + 0.1 * ((i * 5) % 3), true);
    }
    const [end, s] = [gz + side * (d - 0.02), side];
    panes.shine([[gx - s * w, floor + 0.7, end], [gx + s * w, floor + 0.7, end], [gx + s * w, floor + eaves, end], [gx - s * w, floor + eaves, end]], 0.8, true);
    panes.shine([[gx - s * w, floor + eaves, end], [gx + s * w, floor + eaves, end], [gx, floor + tall, end], [gx, floor + tall, end]], 0.6, true);
  }
}

function marina(pieces: BufferGeometry[], small: BufferGeometry[], solid: Solid, lamps: Lamp[]): void {
  const { middle, end } = MARINA;
  // Along the edge of the quay, and out on the pontoon.
  for (let x = 12; x < 88; x += 12) {
    small.push(streetLamp().translate(x, QUAY, 88.6));
    lamps.push(lampAt(x, QUAY + 3.9, 88.6));
  }
  solid.add(bar(2.4, 0.35, end - 93).translate(middle, 0.5, (end + 93) / 2), wood);
  solid.add(bar(1.4, 0.12, 5.2).rotateX(0.27).translate(middle, 1.35, 91.6), finish.steel);
  for (const z of [96, 106, end - 1]) for (const side of [-1, 1]) solid.add(rod([middle + side * 1.3, -4, z], [middle + side * 1.3, 2.2, z], 0.13, 7), wood);
  for (const z of [95, 105, end - 0.6]) {
    solid.add(rod([middle, 0.6, z], [middle, 2.4, z], 0.05, 5), iron);
    lamps.push(lampAt(middle, 2.5, z));
  }
  [['#e4e2da', 9, true], ['#1f3f5c', 7, false], ['#8a2a1c', 8.4, true], ['#e4e2da', 7.4, false], ['#23503f', 9.2, true], ['#e4e2da', 8.2, true], ['#c08a2c', 6.6, false], ['#1f3f5c', 8.8, true]].forEach(([colour, long, sails], i) => {
    const side = i % 2 ? 1 : -1;
    pieces.push(yacht(long as number, colour as string, sails as boolean).rotateY(side === 1 ? 0.03 : Math.PI - 0.02).translate(middle + side * (1.7 + (long as number) / 2), 0, 96.5 + Math.floor(i / 2) * 5.4));
  });
}

/** Rock by the sea, grass and moss above. */
function hill(): BufferGeometry {
  const { x: [x0, x1], z: [z0, z1] } = KNOLL_AREA;
  const ground = new Solid().add(skin((u, v, out) => {
    const [x, z] = [x0 + (x1 - x0) * v, z0 + (z1 - z0) * u];
    out.set(x, knollAt(x, z), z);
  }, 60, 34), { ...finish.painted('#ffffff', 0.3), roughness: 0.97 }).build().toNonIndexed();
  const [at, facing, colour] = ['position', 'normal', 'color'].map((name) => ground.getAttribute(name)) as [BufferAttribute, BufferAttribute, BufferAttribute];
  // Rock breaks along edges, so each face catches the light for itself. Where it is green it is soft.
  const crack = tilingNoise(64, 6, 4, 'knoll rock', true);
  const sharp = ground.clone();
  sharp.computeVertexNormals();
  const edges = sharp.getAttribute('normal');
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const patch = 0.5 + 0.5 * Math.sin(x * 0.7 + 2 * Math.sin(z * 0.4)) * Math.sin(z * 0.6);
    const green = Math.min(1, Math.max(0, (y - 1.6) / 1.4)) * Math.min(1, Math.max(0, (facing.getY(i) - 0.72 - patch * 0.08) * 9));
    // Lighter and darker bands, as the ice left them.
    const cell = (of: number) => ((Math.round(of) % 64) + 64) % 64;
    const grain = 0.45 + 0.95 * crack[cell(z * 0.9 + x * 0.35) * 64 + cell(y * 2.6)]!;
    if (green < 0.5) facing.setXYZ(i, facing.getX(i) * 0.4 + edges.getX(i) * 0.6, facing.getY(i) * 0.4 + edges.getY(i) * 0.6, facing.getZ(i) * 0.4 + edges.getZ(i) * 0.6);
    const rock = y < 0.7 ? [0.03, 0.032, 0.026] : [0.27 * grain, 0.25 * grain, 0.225 * grain];
    const moss = [0.075 + patch * 0.07, 0.115 + patch * 0.03, 0.035];
    colour.setXYZ(i, ...(rock.map((c, k) => c * (1 - green) + moss[k]! * green) as [number, number, number]));
  }
  // Everything it is welded together with has an index.
  return ground.setIndex(Array.from({ length: at.count }, (_, i) => i));
}

function knoll(pieces: BufferGeometry[], solid: Solid, panes: Panes, lamps: Lamp[]): void {
  pieces.push(hill());
  for (const cabin of CABINS) raise(solid, panes, cabin);
  for (const { x, y, z, tall, birch: leaves } of FIRS) pieces.push((leaves ? birch(tall * 0.75, `${x}`) : fir(tall)).translate(x, y - 0.3, z));
  pieces.push(flag(FLAG.high, 3.4).translate(FLAG.x, knollAt(FLAG.x, FLAG.z) - 0.2, FLAG.z), bench().rotateY(1.5).translate(FLAG.x + 3, knollAt(FLAG.x + 3, FLAG.z), FLAG.z));
  // Steps of timber up from the quay to the flag, with a few lamps.
  const steps = 26;
  for (let i = 0; i <= steps; i += 1) {
    const [x, z] = [89 + ((FLAG.x - 91) * i) / steps, 44 - ((44 - FLAG.z) * i) / steps + Math.sin(i * 0.3) * 1.4];
    const y = Math.max(QUAY, knollAt(x, z) + 0.12);
    solid.add(bar(0.75, 0.14, 1.7).rotateY(0.4).translate(x, y, z), wood);
    if (i % 7 === 3) {
      pieces.push(streetLamp().scale(0.8, 0.8, 0.8).translate(x, y, z + 1.4));
      lamps.push(lampAt(x, y + 3.1, z + 1.4));
    }
  }
}

export function quarter(): Built {
  const [solid, panes, pieces, small, lamps, bulbs] = [new Solid(), new Panes(), [] as BufferGeometry[], [] as BufferGeometry[], [] as Lamp[], [] as Lamp[]];
  square(small, solid, lamps, bulbs);
  buildings(small, solid, panes, bulbs);
  marina(pieces, small, solid, lamps);
  knoll(pieces, solid, panes, lamps);
  return { solid: mergeGeometries([solid.build(), ...pieces]), small: mergeGeometries(small), panes: panes.build(), lamps, bulbs };
}
