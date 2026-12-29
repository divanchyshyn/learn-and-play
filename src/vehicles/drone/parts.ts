import type { BufferGeometry } from 'three';
import type { Vector3 } from 'three';
import { bar, beam, box, cable, pipe, rod, skin, turned } from '../../three/shapes';
import type { Point } from '../../three/shapes';
import { finish, Solid } from '../../three/solid';

/** A lifting drone with six arms: 10 m from tip to tip, y = 0 under its skids. */

/** What is painted over when the player chooses another colour. */
export const white = finish.painted('#e4e3da', 0.2);
const orange = finish.painted('#cf4a16', 0.2);
const carbon = { colour: '#24282b', roughness: 0.45, metalness: 0.25, wear: 0.15 };
const black = finish.painted('#15181a', 0.2);
const aluminium = { ...finish.steel, wear: 0.15 };

/** The edge where the cover meets the tub. */
const RIM = 2.35;
const LENGTH = { aft: -2.5, nose: 2.8 } as const;

const signed = (value: number, power: number): number => Math.sign(value) * Math.abs(value) ** power;
/** How full the body is, from 0 at its ends to 1. */
const full = (s: number): number => Math.max(0, 1 - Math.abs(2 * s - 1) ** 3.2);
const halfWidth = (s: number): number => 1.02 * full(s) ** 0.45;
const along = (s: number): number => LENGTH.aft + (LENGTH.nose - LENGTH.aft) * s;
const at = (x: number): number => (x - LENGTH.aft) / (LENGTH.nose - LENGTH.aft);

/** The underside, a little inside for the lining. */
const depth = (s: number): number => 0.95 * full(s) ** 0.6;
export const bellyAt = (x: number): number => RIM - depth(at(x));

/** Half a tube: `up` is 1 for the cover and −1 for the tub. */
function half(up: 1 | -1, height: (s: number) => number, inset = 0, from = 0, to = 1): BufferGeometry {
  const inside = inset > 0;
  return skin((u, v, out: Vector3) => {
    const s = from + (to - from) * u;
    const angle = Math.PI * ((up > 0) === inside ? 1 - v : v);
    const [w, h] = [Math.max(0, halfWidth(s) - inset), Math.max(0, height(s) - inset)];
    out.set(along(s), RIM + up * h * Math.sin(angle) ** 0.62, w * signed(Math.cos(angle), 0.62));
  }, Math.max(2, Math.ceil(28 * (to - from))), 16);
}

const rimLine = (side: number, lift = 0, out = 0, from = 0.02, to = 0.98): Point[] =>
  Array.from({ length: 17 }, (_, i) => from + ((to - from) * i) / 16).map((s): Point => [along(s), RIM + lift, side * (halfWidth(s) + out)]);

/** The open tub, before any part is bought. */
export function body(): BufferGeometry {
  const solid = new Solid()
    .add(half(-1, depth), white)
    .add(half(-1, depth, 0.05), carbon);
  for (const side of [1, -1]) {
    solid.add(cable(rimLine(side), 0.045, 28, 6), carbon);
    solid.add(cable(rimLine(side, -0.3, -0.035, 0.12, 0.86), 0.05, 24, 5), orange);
  }
  // Ribs and a floor to fasten things on.
  solid.add(bar(3.7, 0.04, 0.9).translate(0.1, 1.56, 0), aluminium);
  for (const x of [-1.75, 0.98, 2.1]) {
    const w = halfWidth(at(x)) - 0.05;
    solid.add(bar(0.05, 0.3, w * 1.7).translate(x, 1.72, 0), aluminium);
    solid.add(beam([x, RIM - 0.05, -w], [x, RIM - 0.05, w], 0.05, 0.06), aluminium);
  }
  // Seats for the arms.
  for (const { root, side } of ARMS) solid.add(box(0.42, 0.26, 0.14, 0.03).translate(root[0], RIM - 0.06, root[2] + 0.02 * side), aluminium);
  return solid.build();
}

const REACH = 3.75;
export const ROTOR = { radius: 1.62, y: 3.34 } as const;
/** Six arms, 60 degrees apart. The root is on the side of the body, the tip under a motor. */
const ARMS = [30, 90, 150, 210, 270, 330].map((degrees) => {
  const angle = (degrees * Math.PI) / 180;
  const [x, z] = [Math.cos(angle) * REACH, Math.sin(angle) * REACH];
  const side = Math.sign(z);
  const rootX = Math.abs(x) < 0.1 ? 0 : Math.sign(x) * 1.35 + 0.1;
  return { root: [rootX, RIM, side * (halfWidth(at(rootX)) - 0.02)] as Point, tip: [x, 2.78, z] as Point, side };
});
export const TIPS: readonly Point[] = ARMS.map(({ tip }) => tip);

const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const ARM_TOPS: readonly Point[] = ARMS.map(({ root, tip }) => {
  const [x, y, z] = between(root, tip, 0.5);
  return [x, y + 0.13, z];
});

export function arms(): BufferGeometry {
  const solid = new Solid();
  for (const { root, tip } of ARMS) {
    solid.add(rod(root, tip, 0.115, 12), carbon);
    solid.add(rod(between(root, tip, 0.02), between(root, tip, 0.16), 0.16, 14), aluminium);
    solid.add(rod(between(root, tip, 0.62), between(root, tip, 0.74), 0.121, 14), orange);
    // The cup that the motor stands in.
    solid.add(turned([[-0.14, 0], [-0.14, 0.2], [0.02, 0.29], [0.08, 0.29], [0.08, 0.24], [0.02, 0]], 14).translate(...tip), aluminium);
    // The cable to the motor.
    solid.add(cable([0.14, 0.4, 0.7, 0.96].map((t) => { const [x, y, z] = between(root, tip, t); return [x, y - 0.135, z] as Point; }), 0.028, 6, 5), black);
  }
  return solid.build();
}

export function motors(): BufferGeometry {
  const solid = new Solid();
  for (const [x, y, z] of TIPS) {
    solid.add(turned([[0.02, 0], [0.02, 0.22], [0.42, 0.22], [0.47, 0.17], [0.47, 0]], 16).translate(x, y, z), black);
    solid.add(turned([[0.1, 0.225], [0.1, 0.245], [0.17, 0.245], [0.17, 0.225]], 16).translate(x, y, z), finish.bronze);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      solid.add(bar(0.03, 0.2, 0.02).rotateY(-a).translate(x + Math.cos(a) * 0.226, y + 0.3, z + Math.sin(a) * 0.226), aluminium);
    }
    solid.add(rod([x, y + 0.45, z], [x, y + 0.6, z], 0.05, 10), finish.steel);
  }
  return solid.build();
}

/** One rotor around the y axis, with its hub at 0. Every other one is turned the other way. */
export function rotor(way: 1 | -1): BufferGeometry {
  const solid = new Solid();
  const blade = (turn: number, from: number, to: number) => skin((u, v, out) => {
    const r = from + (to - from) * u;
    const t = r / ROTOR.radius;
    const chord = 0.3 * Math.min(1, 0.35 + t * 3) * (1 - 0.5 * t) * (t > 0.96 ? 0.8 : 1);
    const twist = 0.42 - 0.3 * t;
    const a = v * Math.PI * 2;
    const [c, d] = [Math.cos(a) * chord * 0.5, Math.sin(a) * 0.018];
    out.set(r, c * Math.sin(twist) + d, way * (c * Math.cos(twist)));
  }, to > 1.5 ? 2 : 7, 6).rotateY(turn);
  for (const turn of [0, Math.PI]) {
    solid.add(blade(turn, 0.08, 1.38), carbon).add(blade(turn, 1.38, ROTOR.radius), orange);
  }
  return solid.add(turned([[-0.06, 0], [-0.06, 0.11], [0.04, 0.12], [0.1, 0.07], [0.12, 0]], 10), aluminium).build();
}

/** How each rotor is turned when it stands still. */
export const RESTS: readonly { way: 1 | -1; turn: number }[] = [20, 75, 130, 200, 250, 325].map((degrees, i) => ({ way: i % 2 ? -1 : 1, turn: (degrees * Math.PI) / 180 }));

/** Under the skids and over the ground. */
export function gear(): BufferGeometry {
  const solid = new Solid();
  for (const side of [1, -1]) {
    const z = 1.62 * side;
    solid.add(pipe([[-2.05, 0.3, z], [-1.8, 0.07, z], [1.9, 0.07, z], [2.3, 0.38, z]], 0.07, 0.3, 8), aluminium);
    for (const x of [-1.5, 0, 1.5]) solid.add(rod([x - 0.12, 0.015, z], [x + 0.12, 0.015, z], 0.03, 8), finish.rubber);
    for (const x of [-1.15, 1.25]) {
      const top: Point = [x * 0.86, 1.78, side * (halfWidth(at(x * 0.86)) - 0.05)];
      const foot: Point = [x, 0.1, z];
      solid.add(rod(top, foot, 0.06, 12), carbon);
      // The shock absorber.
      solid.add(rod(between(top, foot, 0.4), between(top, foot, 0.72), 0.085, 12), orange);
      solid.add(box(0.34, 0.28, 0.12, 0.03).translate(...top), aluminium);
      solid.add(rod([x, 0.07, z - 0.001], [x + 0.001, 0.2, z], 0.1, 12), aluminium);
    }
    solid.add(rod([-1.0, 1.0, side * 1.36], [1.12, 1.0, side * 1.36], 0.035, 8), carbon);
  }
  return solid.build();
}
/** On the bar between the legs. */
export const GEAR_TOPS: readonly Point[] = [1, -1].flatMap((side): Point[] => [-0.8, 0.9].map((x) => [x, 1.03, 1.36 * side]));

export function battery(): BufferGeometry {
  const solid = new Solid().add(bar(2.5, 0.05, 0.16).translate(-0.4, 2.16, 0), finish.bronze);
  for (const x of [-1.25, -0.42, 0.41]) {
    for (const side of [1, -1]) {
      solid.add(box(0.72, 0.52, 0.56, 0.04).translate(x, 1.86, 0.34 * side), finish.painted('#2c5f86', 0.15));
      solid.add(bar(0.74, 0.09, 0.58).translate(x, 1.98, 0.34 * side), black);
      solid.add(bar(0.1, 0.07, 0.24).translate(x, 2.15, 0.17 * side), finish.painted('#b3261c', 0.1));
      solid.add(pipe([[x - 0.12, 2.12, 0.42 * side], [x - 0.12, 2.24, 0.42 * side], [x + 0.12, 2.24, 0.42 * side], [x + 0.12, 2.12, 0.42 * side]], 0.018, 0.05, 4), finish.steel);
    }
  }
  return solid.build();
}
export const BATTERY_TOPS: readonly Point[] = [1, -1].flatMap((side): Point[] => [-1.25, 0.41].map((x) => [x, 2.24, 0.42 * side]));

export function autopilot(): BufferGeometry {
  const solid = new Solid().add(box(0.72, 0.4, 0.84, 0.03).translate(1.52, 1.8, 0), aluminium);
  for (let i = 0; i < 9; i += 1) solid.add(bar(0.6, 0.12, 0.02).translate(1.52, 2.05, -0.34 + i * 0.085), aluminium);
  for (const z of [-0.26, 0, 0.26]) solid.add(rod([1.86, 1.8, z], [1.95, 1.8, z], 0.055, 10), black);
  for (const z of [-0.3, -0.18]) solid.add(bar(0.03, 0.03, 0.05).translate(1.885, 1.92, z), finish.painted('#3da35a', 0));
  solid.add(cable([[1.94, 1.8, 0.26], [2.08, 1.86, 0.3], [2.05, 2.05, 0.36], [1.85, 2.1, 0.42]], 0.03, 16, 6), orange);
  return solid.build();
}

/** Under the belly: a drum, and a hook on a short wire. */
export function winch(): BufferGeometry {
  const belly = bellyAt(0);
  const solid = new Solid()
    .add(box(1, 0.08, 0.56, 0.02).translate(0, belly - 0.03, 0), aluminium)
    .add(rod([0, belly - 0.24, -0.2], [0, belly - 0.24, 0.2], 0.13, 18), finish.steel);
  for (const side of [1, -1]) {
    solid.add(box(0.5, 0.42, 0.05, 0.02).translate(0, belly - 0.22, 0.23 * side), aluminium);
    solid.add(rod([0, belly - 0.24, 0.24 * side], [0, belly - 0.24, 0.3 * side], 0.09, 12), black);
  }
  solid.add(box(0.34, 0.2, 0.24, 0.03).translate(0.4, belly - 0.16, 0), black);
  solid.add(rod([0.12, belly - 0.24, 0], [0.12, belly - 0.62, 0], 0.016, 6), finish.steel);
  solid.add(box(0.12, 0.16, 0.1, 0.03).translate(0.12, belly - 0.68, 0), orange);
  const bend = Array.from({ length: 9 }, (_, i): Point => {
    const a = Math.PI * (0.5 - (i / 8) * 1.35);
    return [0.12 + Math.cos(a) * 0.09, belly - 0.87 + Math.sin(a) * 0.1, 0];
  });
  return solid.add(cable(bend, 0.024, 20, 8), finish.steel).build();
}

/** A stabilised camera that hangs under the nose. */
export function camera(): BufferGeometry {
  const x = 2.05;
  const top = bellyAt(x);
  const solid = new Solid()
    .add(turned([[-0.1, 0], [-0.1, 0.17], [0.06, 0.2], [0.06, 0]], 20).translate(x, top, 0), aluminium)
    .add(rod([x, top - 0.08, 0], [x, top - 0.2, 0], 0.07, 12), black)
    .add(beam([x, top - 0.2, -0.27], [x, top - 0.2, 0.27], 0.07, 0.07), aluminium);
  for (const side of [1, -1]) solid.add(beam([x, top - 0.17, 0.27 * side], [x, top - 0.46, 0.27 * side], 0.08, 0.05), aluminium);
  solid.add(rod([x, top - 0.42, -0.22], [x, top - 0.42, 0.22], 0.2, 22), black);
  for (const [z, radius] of [[0.09, 0.085], [-0.09, 0.055]] as const) {
    solid.add(rod([x + 0.12, top - 0.43, z], [x + 0.23, top - 0.45, z], radius, 18), black);
    solid.add(rod([x + 0.228, top - 0.45, z], [x + 0.236, top - 0.452, z], radius * 0.8, 18), finish.glass);
  }
  return solid.build();
}
export const CAMERA_TOP: Point = [2.05, bellyAt(2.05) - 0.16, 0];

/** Two strong lamps under the front, joined by the bar that turns them. */
const SEARCH = { x: 1.42, z: 0.6 } as const;
export function searchlights(): BufferGeometry {
  const { x } = SEARCH;
  const y = bellyAt(x) - 0.2;
  const solid = new Solid().add(rod([x, y, -0.86], [x, y, 0.86], 0.035, 10), aluminium);
  for (const side of [1, -1]) {
    const z = SEARCH.z * side;
    solid.add(beam([x, y, 0.3 * side], [x, bellyAt(x) + 0.12, 0.42 * side], 0.08, 0.05), aluminium);
    solid.add(turned([[-0.2, 0], [-0.2, 0.1], [-0.02, 0.16], [0.14, 0.18], [0.14, 0.15], [0.08, 0.15]], 18).rotateZ(-Math.PI / 2 - 0.25).translate(x, y - 0.02, z), black);
    solid.add(turned([[0.1, 0.152], [0.105, 0]], 18).rotateZ(-Math.PI / 2 - 0.25).translate(x, y - 0.02, z), finish.painted('#fff3d6', 0));
  }
  return solid.build();
}
export const SEARCH_TOPS: readonly Point[] = [1, -1].map((side) => [SEARCH.x, bellyAt(SEARCH.x) - 0.17, 0.8 * side]);
export const SEARCH_LAMPS = [1, -1].map((side) => ({ at: [SEARCH.x + 0.14, bellyAt(SEARCH.x) - 0.26, SEARCH.z * side] as Point, colour: '#ffeccb' }));

/** A horn on the bar between the legs, to its left. */
export const SPEAKER: Point = [0.35, 1, -1.36];
export function loudspeaker(): BufferGeometry {
  const [x, y, z] = SPEAKER;
  const horn = turned([[-0.34, 0], [-0.34, 0.1], [-0.16, 0.1], [-0.14, 0.05], [0.04, 0.08], [0.2, 0.16], [0.3, 0.27], [0.33, 0.27], [0.3, 0.24], [0.04, 0.05]], 20);
  return new Solid()
    .add(horn.rotateZ(-Math.PI / 2 - 0.12).translate(x + 0.1, y - 0.3, z), white)
    .add(box(0.16, 0.34, 0.1, 0.02).translate(x, y - 0.12, z), aluminium)
    .add(rod([x - 0.1, y, z], [x + 0.1, y, z], 0.055, 10), aluminium)
    .build();
}

const lid = (s: number): number => 0.62 * full(s) ** 0.75;
export const lidAt = (x: number): number => RIM + lid(at(x));

export function cover(): BufferGeometry {
  const solid = new Solid()
    .add(half(1, lid), white)
    .add(half(1, (s) => lid(s) + 0.006, 0, 0.3, 0.36), orange)
    .add(half(1, (s) => lid(s) + 0.006, 0, 0.385, 0.4), orange);
  // A dark window for the sensors in the nose, and louvres for the air.
  solid.add(half(1, (s) => lid(s) + 0.008, 0, 0.87, 0.95), finish.glass);
  for (const side of [1, -1]) {
    solid.add(cable(rimLine(side, 0.03, 0.012), 0.022, 28, 4), black);
    for (let i = 0; i < 6; i += 1) {
      const x = 0.55 + i * 0.13;
      solid.add(bar(0.05, 0.025, 0.42).rotateX(0.2 * side).translate(x, lidAt(x) + 0.005, 0.38 * side), black);
    }
  }
  return solid.build();
}
export const COVER_TOPS: readonly Point[] = [-1.5, 1.5].flatMap((x): Point[] => [1, -1].map((side) => [x, lidAt(x) - 0.02, 0.35 * side]));

/** In a canister, ready to be shot out if a motor stops. */
export function parachute(): BufferGeometry {
  const [x, y] = [-1.1, lidAt(-1.1)];
  return new Solid()
    .add(turned([[-0.08, 0.36], [0.02, 0.36], [0.04, 0.27], [0.4, 0.27], [0.4, 0.3], [0.47, 0.29], [0.52, 0.2], [0.53, 0]], 26).translate(x, y, 0), orange)
    .add(turned([[0.14, 0.272], [0.14, 0.28], [0.24, 0.28], [0.24, 0.272]], 26).translate(x, y, 0), white)
    .build();
}
export const PARACHUTE_TOP: Point = [-1.1, lidAt(-1.1) + 0.53, 0];

export const ANTENNA = { x: -0.1, top: lidAt(-0.1) + 1 } as const;
export function antenna(): BufferGeometry {
  const { x, top } = ANTENNA;
  const y = lidAt(x);
  return new Solid()
    .add(turned([[-0.04, 0.17], [0.03, 0.17], [0.05, 0.05], [0.05, 0]], 16).translate(x, y, 0), aluminium)
    .add(rod([x, y, 0], [x, top - 0.06, 0], 0.035, 10), carbon)
    .add(turned([[-0.1, 0], [-0.1, 0.13], [-0.03, 0.2], [0, 0.19], [0.04, 0.1], [0.05, 0]], 22).translate(x, top - 0.05, 0), white)
    .add(rod([x, y + 0.42, 0], [x + 0.34, y + 0.42, 0], 0.02, 8), carbon)
    .add(rod([x + 0.34, y + 0.3, 0], [x + 0.34, y + 0.82, 0], 0.014, 6), black)
    .build();
}

const lampAt = ([x, y, z]: Point): Point => [x * 1.075, y - 0.02, z * 1.075];
/** Red to the left and green to the right, as on every aircraft, and white behind. */
export const LIGHTS = TIPS.map((tip, i) => ({ at: lampAt(tip), colour: i === 2 || i === 3 ? '#fff1d8' : tip[2] > 0 ? '#35d07a' : '#ff4a35' }));
export const LIGHT_TOPS: readonly Point[] = LIGHTS.map(({ at: [x, y, z] }) => [x, y + 0.08, z]);
export function lights(): BufferGeometry {
  const solid = new Solid();
  LIGHTS.forEach(({ at: [x, y, z], colour }) => {
    solid.add(turned([[-0.09, 0], [-0.09, 0.05], [-0.05, 0.075], [0.03, 0.075], [0.07, 0.04], [0.08, 0]], 14).translate(x, y, z), finish.painted(colour, 0));
    solid.add(turned([[-0.11, 0], [-0.11, 0.09], [-0.06, 0.09], [-0.06, 0]], 14).translate(x, y, z), black);
  });
  return solid.build();
}

/** A wagon on the rails of the slip. Pads carry the belly until the drone has legs. */
export function cradle(): BufferGeometry {
  const solid = new Solid();
  const green = finish.painted('#3d5a4e', 0.8);
  for (const z of [-1.9, 1.9]) {
    solid.add(beam([-2.7, -0.62, z], [2.7, -0.62, z], 0.34, 0.3), green);
    for (const x of [-2.1, -0.7, 0.7, 2.1]) solid.add(rod([x, -0.92, z - 0.09], [x, -0.92, z + 0.09], 0.2, 14), finish.darkSteel);
  }
  for (const x of [-1.5, 0, 1.5]) solid.add(beam([x, -0.36, -2.15], [x, -0.36, 2.15], 0.24, 0.24), green);
  for (const z of [-1.62, 1.62]) solid.add(box(4.1, 0.24, 0.36, 0.02).translate(0.1, -0.12, z), finish.timber);
  for (const x of [-1.5, 1.5]) {
    const top = bellyAt(x);
    for (const side of [1, -1]) {
      solid.add(rod([x, -0.3, 0.42 * side], [x, top - 0.06, 0.42 * side], 0.07, 12), green);
      solid.add(box(0.5, 0.16, 0.26, 0.03).translate(x, top - 0.02, 0.42 * side), finish.rubber);
      solid.add(rod([x - 0.6 * Math.sign(x), -0.3, 0.42 * side], [x, top - 0.4, 0.42 * side], 0.04, 8), green);
    }
  }
  return solid.build();
}

/** How high the deck of the landing float is above the sea. */
export const DECK = 1.25;
/** A moored float with an H, where the drone lands. */
export function float(): BufferGeometry {
  const solid = new Solid();
  const deck = finish.painted('#46524f', 0.7);
  const mark = finish.painted('#e4e3da', 0.5);
  const half2 = 6.3;
  solid.add(box(half2 * 2, 0.36, half2 * 2, 0.05).translate(0, -0.2, 0), deck);
  for (const z of [-4.4, 0, 4.4]) solid.add(rod([-half2 + 0.2, -1.15, z], [half2 - 0.2, -1.15, z], 0.82, 22), finish.painted('#8a2a1c', 0.8));
  for (const x of [-4.5, 0, 4.5]) solid.add(beam([x, -0.42, -half2 + 0.1], [x, -0.42, half2 - 0.1], 0.3, 0.24), finish.darkSteel);
  // The ring and the H, painted on.
  const ring = (from: number, to: number) => skin((u, v, out) => {
    const [r, a] = [from + (to - from) * v, u * Math.PI * 2];
    out.set(Math.cos(a) * r, -0.012, -Math.sin(a) * r);
  }, 64, 1);
  solid.add(ring(4.7, 4.35), finish.painted('#cf8d14', 0.5));
  for (const z of [-1, 1]) solid.add(bar(3, 0.01, 0.5).translate(0, -0.014, z), mark);
  solid.add(bar(0.5, 0.01, 1.6).translate(0, -0.014, 0), mark);
  const edge = half2 - 0.12;
  for (const side of [1, -1]) {
    solid.add(beam([-half2, 0.02, edge * side], [half2, 0.02, edge * side], 0.12, 0.2), finish.painted('#cf8d14', 0.6));
    solid.add(beam([edge * side, 0.02, -half2], [edge * side, 0.02, half2], 0.12, 0.2), finish.painted('#cf8d14', 0.6));
    for (const x of [-4.2, -1.4, 1.4, 4.2]) {
      solid.add(turned([[-0.28, 0.2], [-0.28, 0.42], [0, 0.5], [0.28, 0.42], [0.28, 0.2]], 18).rotateX(Math.PI / 2).translate(x, -0.45, (half2 + 0.24) * side), finish.rubber);
      solid.add(rod([x, -0.02, half2 * side], [x, -0.4, (half2 + 0.24) * side], 0.03, 6), finish.rope);
    }
    for (const x of [-5.5, 5.5]) {
      solid.add(turned([[0, 0.12], [0.34, 0.1], [0.36, 0.17], [0.44, 0.17], [0.46, 0]], 14).translate(x, 0, 5.5 * side), finish.darkSteel);
      solid.add(turned([[0, 0.09], [0.12, 0.08], [0.17, 0]], 12).translate(x * 0.84, 0, 5.75 * side), finish.painted('#f2b451', 0));
    }
  }
  // A mast with a wind bag.
  solid.add(rod([-5.6, 0, 0], [-5.6, 3.4, 0], 0.05, 10), mark);
  solid.add(turned([[0, 0.26], [0.45, 0.23], [0.45, 0.23]], 14).rotateZ(-1.9).translate(-5.56, 3.3, 0), orange);
  solid.add(turned([[0.45, 0.23], [0.9, 0.19]], 14).rotateZ(-1.9).translate(-5.56, 3.3, 0), mark);
  solid.add(turned([[0.9, 0.19], [1.35, 0.14]], 14).rotateZ(-1.9).translate(-5.56, 3.3, 0), orange);
  return solid.build();
}
