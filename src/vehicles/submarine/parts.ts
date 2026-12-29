import { MathUtils } from 'three';
import type { BufferGeometry } from 'three';
import { bar, beam, box, cable, outline, panel, pipe, propeller as blades, rod, skin, turned, walls } from '../../three/shapes';
import type { Point } from '../../three/shapes';
import { finish, Solid } from '../../three/solid';

/** A small research submarine for two: 10 m long, with its keel at y = 0.35. */

/** What is painted over when the player chooses another colour. */
export const yellow = finish.painted('#d0a01c', 0.25);
const white = finish.painted('#dedcd2', 0.25);
const black = finish.painted('#15181a', 0.3);
const orange = finish.painted('#b3401c', 0.2);
const steel = { ...finish.steel, wear: 0.2 };

/** The middle of the hull. */
const AXIS = 1.9;
const R = 1.1;
const FRONT = 3;
/** The hull is a tube with a long tail. */
const radius = (x: number): number => (x > -1.8 ? R : MathUtils.lerp(0.36, R, Math.sin((MathUtils.clamp((x + 4.7) / 2.9, 0, 1) * Math.PI) / 2)));

/** The skin of the hull between two places, from the angle `low` to `high`, where 0 is the top. */
const shell = (from: number, to: number, low: number, high: number, steps: number, out = 0): BufferGeometry =>
  skin((u, v, at) => {
    const x = MathUtils.lerp(from, to, u);
    const angle = MathUtils.lerp(high, low, v);
    at.set(x, AXIS + Math.cos(angle) * (radius(x) + out), Math.sin(angle) * (radius(x) + out));
  }, steps, 32);
/** Turned around the length of the boat. */
const round = (profile: readonly (readonly [x: number, r: number])[], sides = 28): BufferGeometry => turned(profile, sides).rotateZ(-Math.PI / 2).translate(0, AXIS, 0);

const DECK = 3.1;
export function body(): BufferGeometry {
  const solid = new Solid()
    .add(shell(-4.7, -1.8, 0, Math.PI * 2, 10), yellow)
    .add(shell(-1.8, FRONT - 0.1, 0, Math.PI * 2, 2), yellow)
    .add(shell(-4.4, FRONT - 0.12, Math.PI * 0.62, Math.PI * 1.38, 14, 0.008), black)
    .add(round([[FRONT - 0.1, R], [FRONT, R - 0.05], [FRONT, 0.92], [1.3, 0.92], [1.3, 0]]), white)
    .add(round([[-4.72, 0], [-4.72, 0.3], [-4.68, 0.36]].reverse() as [number, number][]).scale(1, 1, 1), steel);
  // Frames around it, as the welds show them.
  for (const x of [-1.8, -0.2, 1.4]) solid.add(round([[x - 0.05, R], [x - 0.04, R + 0.025], [x + 0.04, R + 0.025], [x + 0.05, R]]), yellow);
  // A deck to walk on.
  solid.add(walls([{ y: 2.86, line: outline(-2.7, 2.2, 0.55, 0.4, 0.3) }, { y: DECK, line: outline(-2.7, 2.2, 0.46, 0.4, 0.3) }]), white);
  solid.add(bar(4.3, 0.012, 0.62).translate(-0.3, DECK + 0.006, 0), finish.rubber);
  // Handles and steps on the side, and eyes to lift it by.
  for (const side of [1, -1]) {
    for (const y of [2.3, 2.6]) {
      const z = Math.sqrt(R ** 2 - (y - AXIS) ** 2);
      solid.add(pipe([[-1.45, y, (z - 0.04) * side], [-1.45, y, (z + 0.12) * side], [-1.05, y, (z + 0.12) * side], [-1.05, y, (z - 0.04) * side]], 0.018, 0.04, 6), steel);
    }
  }
  // The floor inside, behind the window.
  solid.add(bar(1.6, 0.05, 1.3).translate(2.15, 1.27, 0), black);
  return solid.build();
}

export const BATTERY_TOPS: readonly Point[] = [[-1.1, 0.78, 0.4], [1.1, 0.78, 0.4], [-1.1, 0.78, -0.4], [1.1, 0.78, -0.4]];
export function battery(): BufferGeometry {
  const solid = new Solid().add(box(2.7, 0.42, 1, 0.08).translate(0, 0.57, 0), black);
  for (const x of [-0.9, -0.3, 0.3, 0.9]) for (const side of [1, -1]) {
    solid.add(box(0.5, 0.26, 0.04, 0.02).translate(x, 0.57, 0.51 * side), finish.painted('#3a4247', 0.2));
    solid.add(bar(0.1, 0.05, 0.03).translate(x, 0.62, 0.54 * side), orange);
  }
  for (const x of [-1.1, 1.1]) solid.add(bar(0.14, 0.16, 0.96).translate(x, 0.82, 0), steel);
  return solid.build();
}

const TANK = { y: 1.8, z: 1.56, r: 0.42 } as const;
export const TANK_TOPS: readonly Point[] = [1, -1].flatMap((side): Point[] => [-1.7, 1.5].map((x) => [x, TANK.y + TANK.r + 0.05, TANK.z * side]));
/** Filled with water to go down, and with air to come up. */
export function tanks(): BufferGeometry {
  const solid = new Solid();
  for (const side of [1, -1]) {
    const tube = turned([[-2.5, 0], [-2.46, 0.16], [-2.3, 0.3], [-2.1, 0.39], [-1.9, TANK.r], [1.8, TANK.r], [2.05, 0.39], [2.28, 0.28], [2.42, 0.14], [2.46, 0]], 20).rotateZ(-Math.PI / 2);
    solid.add(tube.translate(0, TANK.y, TANK.z * side), yellow);
    for (const x of [-1.7, 1.5]) {
      solid.add(turned([[-0.06, TANK.r + 0.002], [-0.05, TANK.r + 0.02], [0.05, TANK.r + 0.02], [0.06, TANK.r + 0.002]], 20).rotateZ(-Math.PI / 2).translate(x, TANK.y, TANK.z * side), black);
      solid.add(beam([x, TANK.y + 0.1, 1.02 * side], [x, TANK.y + 0.1, 1.25 * side], 0.14, 0.2), black);
      solid.add(rod([x, TANK.y + TANK.r, TANK.z * side], [x, TANK.y + TANK.r + 0.06, TANK.z * side], 0.05, 8), steel);
    }
    // Slots the water goes through.
    for (let i = 0; i < 5; i += 1) solid.add(bar(0.26, 0.06, 0.03).translate(-1.1 + i * 0.48, TANK.y - 0.16, (TANK.z + 0.385) * side), black);
  }
  return solid.build();
}

export const SEAT_TOPS: readonly Point[] = [0.36, -0.36].map((z) => [1.72, 2.42, z]);
export function seats(): BufferGeometry {
  const solid = new Solid();
  const cloth = { ...finish.rubber, colour: '#7a2f1b' };
  for (const z of [0.36, -0.36]) {
    solid.add(box(0.5, 0.12, 0.46, 0.04).translate(2, 1.62, z), cloth);
    solid.add(box(0.12, 0.66, 0.46, 0.04).rotateZ(0.14).translate(1.74, 1.98, z), cloth);
    solid.add(box(0.1, 0.18, 0.26, 0.03).translate(1.7, 2.36, z), cloth);
    solid.add(rod([2, 1.3, z], [2, 1.58, z], 0.05, 10), steel);
    // A stick to steer with.
    solid.add(rod([2.45, 1.32, z], [2.36, 1.72, z], 0.02, 6), steel).add(rod([2.36, 1.7, z], [2.34, 1.82, z], 0.035, 8), black);
  }
  solid.add(bar(1, 0.04, 1).translate(2.2, 1.32, 0), steel);
  solid.add(box(0.12, 0.28, 1, 0.03).translate(2.62, 1.45, 0), black);
  for (const z of [-0.3, -0.1, 0.1, 0.3]) solid.add(bar(0.02, 0.12, 0.14).translate(2.555, 1.48, z), finish.painted('#5fae9a', 0));
  return solid.build();
}

export const DOME_TOPS: readonly Point[] = [0.4, -0.4].map((z) => [FRONT + 0.06, AXIS + Math.sqrt(1.06 ** 2 - z ** 2), z]);
/** A thick clear dome, held by a ring with bolts. */
export function dome(): BufferGeometry {
  const profile = Array.from({ length: 10 }, (_, i): [number, number] => {
    const a = (i / 9) * (Math.PI / 2);
    return [FRONT + 0.05 + Math.sin(a) * 0.84, Math.cos(a) * 0.95];
  });
  const solid = new Solid()
    .add(round(profile, 32), finish.glass)
    .add(round([[FRONT, 0.92], [FRONT, 1.07], [FRONT + 0.12, 1.07], [FRONT + 0.16, 1], [FRONT + 0.14, 0.93]], 32), steel);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const at = (x: number): Point => [x, AXIS + Math.cos(a) * 1.01, Math.sin(a) * 1.01];
    solid.add(rod(at(FRONT + 0.1), at(FRONT + 0.18), 0.032, 6), black);
  }
  return solid.build();
}

export const RUDDER_TOP: Point = [-3.95, AXIS + 1.42, 0];
/** Four fins on a collar, that goes on from behind. */
export function rudders(): BufferGeometry {
  const solid = new Solid().add(round([[-4.3, 0.56], [-4.3, 0.62], [-3.75, 0.86], [-3.75, 0.8]]), black);
  const fin = (turn: number): void => {
    const at = (x: number, r: number, side: number): Point => [x, AXIS + r * Math.cos(turn) - side * Math.sin(turn), r * Math.sin(turn) + side * Math.cos(turn)];
    for (const [line, tint] of [
      [[[-3.72, 0.7], [-3.9, 1.38], [-4.16, 1.38], [-4.16, 0.5]], yellow],
      [[[-4.2, 0.62], [-4.2, 1.38], [-4.55, 1.32], [-4.62, 0.66]], orange],
    ] as const) {
      for (const side of [1, -1]) {
        const four = line.map(([x, r]) => at(x, r, 0.04 * side)) as unknown as [Point, Point, Point, Point];
        solid.add(panel(side > 0 ? [four[3], four[2], four[1], four[0]] : four, 0.001), tint);
        solid.add(panel(side > 0 ? four : [four[3], four[2], four[1], four[0]], 0.001), tint);
      }
      line.forEach(([x, r], i) => {
        const [x2, r2] = line[(i + 1) % 4]!;
        solid.add(rod(at(x, r, 0), at(x2, r2, 0), 0.042, 6), tint);
      });
    }
    solid.add(rod(at(-4.18, 0.5, 0), at(-4.18, 1.42, 0), 0.03, 6), steel);
  };
  for (let i = 0; i < 4; i += 1) fin((i * Math.PI) / 2);
  return solid.build();
}

/** The middle of the propeller. */
export const PROPELLER: Point = [-5.45, AXIS, 0];
export const MOTOR_TOP: Point = [-5.4, AXIS + 0.86, 0];
/** The electric motor, with the ring that guards the propeller. */
export function motor(): BufferGeometry {
  const solid = new Solid()
    .add(round([[-5.28, 0], [-5.28, 0.16], [-5.2, 0.28], [-4.85, 0.32], [-4.78, 0.42], [-4.72, 0.42], [-4.72, 0]]), steel)
    .add(round([[-5.72, 0.76], [-5.7, 0.8], [-5.4, 0.86], [-5.12, 0.85], [-5.08, 0.8], [-5.2, 0.76], [-5.72, 0.75]], 32), black);
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    solid.add(rod([-5, AXIS + Math.cos(a) * 0.26, Math.sin(a) * 0.26], [-5.18, AXIS + Math.cos(a) * 0.8, Math.sin(a) * 0.8], 0.035, 8), black);
  }
  for (const x of [-5.1, -5, -4.9]) solid.add(round([[x - 0.02, 0.29], [x - 0.02, 0.345], [x + 0.02, 0.345], [x + 0.02, 0.29]], 20), steel);
  return solid.build();
}
/** Around the x axis, with its hub at 0. */
export const propeller = (): BufferGeometry => new Solid()
  .add(blades(5, 0.72, 0.13, 0.9), finish.bronze)
  .add(turned([[-0.26, 0], [-0.2, 0.09], [-0.08, 0.14], [0.18, 0.14], [0.18, 0]], 18).rotateZ(-Math.PI / 2), finish.bronze)
  .build();

export const PLANE_TOPS: readonly Point[] = [1, -1].map((side) => [1.75, 2.56, 1.5 * side]);
/** Wings that steer it up and down. */
export function planes(): BufferGeometry {
  const solid = new Solid();
  for (const side of [1, -1]) {
    solid.add(box(0.75, 0.09, 1.02, 0.04).translate(1.72, 2.5, 1.55 * side), orange);
    solid.add(box(0.66, 0.13, 0.05, 0.02).translate(1.72, 2.5, 2.06 * side), black);
    solid.add(rod([1.75, 2.5, 0.88 * side], [1.75, 2.5, 1.2 * side], 0.075, 12), steel);
    solid.add(rod([1.75, 2.5, 1.5 * side], [1.75, 2.57, 1.5 * side], 0.04, 8), steel);
  }
  return solid.build();
}

const TOP = 4.25;
export const TOWER_TOPS: readonly Point[] = [[-0.85, TOP, 0], [0.45, TOP, 0]];
export function tower(): BufferGeometry {
  const solid = new Solid()
    .add(walls([
      { y: DECK, line: outline(-1.25, 0.95, 0.5, 0.45, 0.4) },
      { y: 3.2, line: outline(-1.2, 0.88, 0.47, 0.45, 0.4) },
      { y: TOP - 0.1, line: outline(-1.02, 0.58, 0.42, 0.4, 0.36) },
      { y: TOP, line: outline(-0.96, 0.5, 0.36, 0.36, 0.32) },
    ]), white)
    .add(walls([{ y: 3.72, line: outline(-1.12, 0.735, 0.452, 0.42, 0.38) }, { y: 3.9, line: outline(-1.1, 0.69, 0.442, 0.42, 0.38) }], false), orange);
  for (const side of [1, -1]) {
    for (const x of [-0.55, 0.05]) {
      solid.add(rod([x, 3.5, 0.44 * side], [x, 3.5, 0.475 * side], 0.14, 18), steel);
      solid.add(rod([x, 3.5, 0.47 * side], [x, 3.5, 0.482 * side], 0.105, 18), finish.glass);
    }
  }
  // Steps up the back.
  for (const y of [3.35, 3.65, 3.95]) solid.add(pipe([[-1.05, y, 0.16], [-1.24, y, 0.16], [-1.24, y, -0.16], [-1.05, y, -0.16]], 0.018, 0.05, 6), steel);
  return solid.build();
}

export const HATCH_TOP: Point = [0.12, TOP + 0.24, 0];
export function hatch(): BufferGeometry {
  const solid = new Solid()
    .add(turned([[TOP - 0.01, 0.31], [TOP + 0.05, 0.31], [TOP + 0.07, 0.28], [TOP + 0.13, 0.18], [TOP + 0.15, 0]], 24).translate(0.12, 0, 0), yellow)
    .add(rod([0.12, TOP + 0.1, 0], [0.12, TOP + 0.24, 0], 0.025, 8), steel)
    .add(cable(Array.from({ length: 13 }, (_, i): Point => [0.12 + Math.cos((i / 6) * Math.PI) * 0.14, TOP + 0.22, Math.sin((i / 6) * Math.PI) * 0.14]), 0.016, 24, 6), steel);
  for (const a of [0, Math.PI / 2]) solid.add(rod([0.12 - Math.cos(a) * 0.14, TOP + 0.22, -Math.sin(a) * 0.14], [0.12 + Math.cos(a) * 0.14, TOP + 0.22, Math.sin(a) * 0.14], 0.012, 6), steel);
  solid.add(bar(0.12, 0.07, 0.2).translate(-0.2, TOP + 0.03, 0), steel);
  return solid.build();
}

export const PERISCOPE_TOP: Point = [-0.62, 5.72, 0];
export function periscope(): BufferGeometry {
  return new Solid()
    .add(turned([[TOP - 0.01, 0.13], [TOP + 0.1, 0.13], [TOP + 0.14, 0.09], [TOP + 0.14, 0]], 16).translate(-0.62, 0, 0), black)
    .add(rod([-0.62, TOP, 0], [-0.62, 5.5, 0], 0.055, 12), steel)
    .add(turned([[5.42, 0.06], [5.46, 0.1], [5.68, 0.1], [5.72, 0.06], [5.72, 0]], 16).translate(-0.62, 0, 0), black)
    .add(rod([-0.56, 5.58, 0], [-0.48, 5.58, 0], 0.075, 14), black)
    .add(rod([-0.49, 5.58, 0], [-0.475, 5.58, 0], 0.058, 14), finish.glass)
    // Radio, beside it.
    .add(rod([-0.8, TOP, 0.14], [-0.8, 5.1, 0.14], 0.014, 6), black)
    .add(bar(0.2, 0.03, 0.17).translate(-0.72, TOP + 0.01, 0.08), black)
    .build();
}

export const AIR_TOPS: readonly Point[] = [[-2.42, DECK + 0.38, 0], [-1.52, DECK + 0.38, 0]];
export function air(): BufferGeometry {
  const solid = new Solid();
  for (const z of [-0.36, -0.12, 0.12, 0.36]) {
    solid.add(turned([[-2.5, 0], [-2.48, 0.06], [-2.42, 0.11], [-1.5, 0.11], [-1.42, 0.07], [-1.38, 0.035], [-1.32, 0.035], [-1.32, 0]], 14).rotateZ(-Math.PI / 2).translate(0, DECK + 0.2, z), z * z < 0.1 ? orange : steel);
  }
  for (const x of [-2.25, -1.65]) {
    solid.add(bar(0.09, 0.1, 0.98).translate(x, DECK + 0.05, 0), black);
    solid.add(bar(0.06, 0.035, 0.98).translate(x, DECK + 0.32, 0), black);
    for (const z of [-0.48, 0.48]) solid.add(bar(0.06, 0.3, 0.03).translate(x, DECK + 0.18, z), black);
  }
  solid.add(rod([-1.34, DECK + 0.2, -0.36], [-1.34, DECK + 0.2, 0.36], 0.02, 6), finish.bronze);
  solid.add(beam([-2.42, DECK + 0.35, 0], [-1.52, DECK + 0.35, 0], 0.05, 0.05), black);
  return solid.build();
}

export const ARM_TOPS: readonly Point[] = [[2.95, 0.72, 0.62], [4.05, 1.12, 0.62]];
/** An arm that can pick things up from the bottom of the sea. */
export function arm(): BufferGeometry {
  const z = 0.62;
  const joint = (x: number, y: number): BufferGeometry => rod([x, y, z - 0.11], [x, y, z + 0.11], 0.095, 14);
  const solid = new Solid()
    // Bolted under the hull.
    .add(beam([2.2, 0.93, z - 0.02], [2.95, 0.62, z], 0.13, 0.16), black)
    .add(box(0.5, 0.12, 0.3, 0.03).rotateZ(-0.06).translate(2.25, 0.96, z - 0.04), black)
    .add(joint(2.95, 0.62), steel)
    .add(beam([2.95, 0.62, z], [4.05, 1.02, z], 0.11, 0.12), orange)
    .add(rod([3.1, 0.58, z], [3.8, 0.86, z], 0.035, 8), steel)
    .add(joint(4.05, 1.02), steel)
    .add(beam([4.05, 1.02, z], [4.6, 0.72, z], 0.09, 0.1), orange)
    .add(joint(4.6, 0.72), steel);
  for (const side of [1, -1]) {
    solid.add(beam([4.6, 0.72, z], [4.78, 0.62 + 0.1 * side, z + 0.09 * side], 0.04, 0.07), steel);
    solid.add(beam([4.78, 0.62 + 0.1 * side, z + 0.09 * side], [4.98, 0.54 + 0.02 * side, z + 0.02 * side], 0.04, 0.07), steel);
  }
  return solid.build();
}

export const LIGHTS: readonly { at: Point; colour: string }[] = [0.72, 0.26, -0.26, -0.72].map((z) => ({ at: [3.02, 3.16, z], colour: '#ffeccb' }));
export const LIGHT_TOPS: readonly Point[] = [0.5, -0.5].map((z) => [2.84, 3.2, z]);
export function lights(): BufferGeometry {
  const solid = new Solid()
    .add(rod([2.84, 3.16, -0.86], [2.84, 3.16, 0.86], 0.04, 10), steel);
  for (const z of [-0.4, 0.4]) solid.add(rod([2.74, 2.88, z], [2.84, 3.16, z], 0.035, 8), steel);
  for (const { at: [x, y, z], colour } of LIGHTS) {
    solid.add(turned([[-0.2, 0], [-0.2, 0.08], [-0.08, 0.12], [0, 0.125], [0, 0.1], [-0.02, 0.1]], 16).rotateZ(-Math.PI / 2).translate(x, y, z), black);
    solid.add(rod([x - 0.03, y, z], [x - 0.01, y, z], 0.1, 16), finish.painted(colour, 0));
  }
  return solid.build();
}

/** A wagon on the rails of the slip, with two saddles for the hull. */
export function cradle(): BufferGeometry {
  const solid = new Solid();
  const green = finish.painted('#3d5a4e', 0.8);
  for (const z of [-1.3, 1.3]) {
    solid.add(beam([-3.2, -0.62, z], [3.2, -0.62, z], 0.34, 0.3), green);
    for (const x of [-2.6, -0.9, 0.9, 2.6]) solid.add(rod([x, -0.92, z - 0.09], [x, -0.92, z + 0.09], 0.2, 14), finish.darkSteel);
  }
  for (const x of [-1.9, 0, 1.9]) solid.add(beam([x, -0.36, -1.6], [x, -0.36, 1.6], 0.24, 0.24), green);
  for (const x of [-1.9, 1.9]) {
    solid.add(box(0.3, 0.86, 0.9, 0.02).translate(x, 0.2, 0), finish.timber);
    for (const side of [1, -1]) {
      solid.add(beam([x, -0.3, 1.2 * side], [x, 0.9, 0.86 * side], 0.16, 0.16), green);
      solid.add(beam([x, 0.62, 0.26 * side], [x, 1.02, 0.86 * side], 0.34, 0.14), finish.timber);
    }
    solid.add(box(0.36, 0.14, 0.5, 0.03).translate(x, 0.72, 0), finish.rubber);
  }
  return solid.build();
}

/** Most of the hull is under water when it lies at its berth. */
export const WATERLINE = 2.35;
