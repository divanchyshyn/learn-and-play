import type { BufferGeometry } from 'three';
import { finish, paint, Solid } from '../../three';
import type { Point } from '../../three';
import { person } from '../../three/life/people';
import { bar, beam, box, cable, rod, turned } from '../../three/shapes';

/** Measures of the catapult, in metres before it is scaled. The arm turns around `pivot`; the winch sits behind it. */
export const ARM = { pivot: 4.2, long: 6.4, short: 1.75, ready: (208 * Math.PI) / 180, letGo: (97 * Math.PI) / 180, end: (74 * Math.PI) / 180 } as const;
export const DRUM = [-4.2, 0.95] as const;
/** Where the ball lies in the cup, along the arm and out from it. */
export const CUP = [6.1, -0.5] as const;

const wood = finish.timber;
const steel = finish.darkSteel;
const rope = finish.rope;

/** Rope wound many times around a joint, along x, with its loose end. */
function lashing(wide: number, around: readonly [y: number, z: number], turns: number): BufferGeometry {
  const line = Array.from({ length: turns * 8 + 1 }, (_, i): Point => {
    const angle = (i / 8) * Math.PI * 2;
    // Square, with soft corners, as rope lies on timber.
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const out = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.75;
    return [(i / (turns * 8) - 0.5) * wide, s * around[0] * out, c * around[1] * out];
  });
  return cable(line, (wide / turns) * 0.52, turns * 12, 5);
}

/** The timber frame, aimed along +x. It stands on y = 0. */
export function frame(): BufferGeometry {
  const solid = new Solid();
  for (const z of [-1, 1]) {
    solid.add(box(7.8, 0.36, 0.36, 0.04).translate(-1.5, 0.38, z), wood);
    for (const x of [-2.1, 2.1]) {
      solid.add(beam([x, 0.5, z], [x * 0.06, ARM.pivot, z * 0.82], 0.28), { ...wood, colour: x > 0 ? '#8a6d4c' : '#7f6446' });
      // An iron shoe with bolts at the foot of each leg.
      solid.add(box(0.5, 0.3, 0.42, 0.02).translate(x, 0.62, z), steel);
      for (const dx of [-0.17, 0.17]) for (const side of [-1, 1]) solid.add(rod([x + dx, 0.66, z + side * 0.2], [x + dx, 0.66, z + side * 0.25], 0.035, 6), finish.steel);
      // Lashed where the cross-piece meets the leg.
      const t = (1.9 - 0.5) / (ARM.pivot - 0.5);
      solid.add(lashing(0.34, [0.16, 0.2], 6).rotateZ(x > 0 ? 0.55 : -0.55).translate(x * (1 - 0.94 * t), 1.9, z * (1 - 0.18 * t)), rope);
      solid.add(lashing(0.26, [0.17, 0.17], 5).rotateZ(Math.PI / 2 + (x > 0 ? 0.48 : -0.48)).translate(x * 0.17, 3.72, z * 0.845), rope);
    }
    // Ends of the long beams bound in iron, and a stay from the front to the tower.
    for (const x of [-5.3, 2.3]) solid.add(box(0.12, 0.41, 0.41, 0.015).translate(x, 0.38, z), steel);
    for (const x of [-4.2, -2.6, 0.4]) for (const dy of [-0.08, 0.08]) solid.add(rod([x, 0.38 + dy, z * 1.17], [x, 0.38 + dy, z * 1.215], 0.032, 6), finish.steel);
    solid.add(cable([[-4.9, 0.6, z], [-2.6, 2.25, z * 0.93], [-0.2, 4.0, z * 0.86]], 0.035, 12, 6), rope);
    solid.add(beam([-1.25, 1.9, z * 0.95], [1.25, 1.9, z * 0.95], 0.18), wood);
    solid.add(box(0.62, 0.5, 0.3, 0.04).translate(0, ARM.pivot, z * 0.82), steel);
    solid.add(turned([[0, 0.24], [0.04, 0.24], [0.06, 0.2], [0.06, 0.15], [0.12, 0.14], [0.14, 0.1], [0.14, 0]], 22).rotateX(z * Math.PI / 2).translate(0, ARM.pivot, z * 0.97), finish.bronze);
    for (const dx of [-0.24, 0.24]) for (const dy of [-0.18, 0.18]) solid.add(rod([dx, ARM.pivot + dy, z * 0.97], [dx, ARM.pivot + dy, z * 1.02], 0.035, 6), finish.steel);
    for (const x of [-4.9, -1.5, 1.9]) {
      // A wooden wheel: an iron tyre, felloes, eight spokes and a hub.
      const wheel = (g: BufferGeometry) => g.rotateX(Math.PI / 2).translate(x, 0.4, z * 1.36);
      solid.add(wheel(turned([[-0.09, 0.37], [-0.09, 0.4], [0.09, 0.4], [0.09, 0.37]], 28)), steel).add(wheel(turned([[-0.08, 0.28], [-0.08, 0.375], [0.08, 0.375], [0.08, 0.28], [-0.08, 0.28]], 28)), wood);
      solid.add(wheel(turned([[-0.15, 0], [-0.15, 0.08], [-0.05, 0.12], [0.05, 0.12], [0.15, 0.08], [0.15, 0]], 16)), { ...wood, colour: '#6d5337' });
      for (let k = 0; k < 8; k += 1) solid.add(beam([0, 0, 0], [Math.cos(k * 0.785) * 0.3, Math.sin(k * 0.785) * 0.3, 0], 0.055, 0.07).translate(x, 0.4, z * 1.36), wood);
      solid.add(rod([x, 0.4, z * 1.5], [x, 0.4, z * 1.55], 0.05, 6), finish.steel);
      solid.add(rod([x, 0.4, z], [x, 0.4, z * 1.5], 0.07, 10), finish.steel);
    }
    // Bearings of the winch.
    solid.add(beam([DRUM[0], 0.5, z * 0.86], [DRUM[0], DRUM[1] + 0.2, z * 0.86], 0.3, 0.16), steel);
  }
  for (const x of [-5.2, -2.6, 0.4, 2.2]) solid.add(box(0.3, 0.28, 2.1, 0.03).translate(x, 0.38, 0), wood);
  solid.add(rod([0, ARM.pivot, -1], [0, ARM.pivot, 1], 0.12, 14), finish.steel);
  return solid.build();
}

/** The arm along +x from the axle, with the cup at its end and the counterweight behind. */
export function arm(): BufferGeometry {
  const solid = new Solid();
  solid.add(beam([-ARM.short, 0, 0], [ARM.long, 0, 0], 0.26, 0.3), wood);
  for (const x of [-1.2, -0.35, 0.35, 1.8, 3.4, 5]) {
    solid.add(box(0.14, 0.36, 0.4, 0.02).translate(x, 0, 0), steel);
    for (const side of [-1, 1]) solid.add(rod([x, 0, side * 0.19], [x, 0, side * 0.24], 0.035, 6), finish.steel);
  }
  // Rope that keeps the timber from splitting.
  for (const [along, turns] of [[1.1, 9], [2.6, 7], [4.2, 7], [5.55, 5]] as const) solid.add(lashing(turns * 0.055, [0.145, 0.165], turns).translate(along, 0, 0), rope);
  // The counterweight: a riveted steel box.
  solid.add(box(1.15, 1.35, 1.15, 0.05).translate(-ARM.short - 0.1, 0.1, 0), finish.painted('#5b6260', 0.8));
  for (const y of [-0.52, 0.72]) solid.add(box(1.22, 0.1, 1.22, 0.02).translate(-ARM.short - 0.1, y, 0), steel);
  for (const side of [-1, 1]) {
    for (const dx of [-0.5, 0.5]) solid.add(box(0.1, 1.3, 0.03, 0.01).translate(-ARM.short - 0.1 + dx, 0.1, side * 0.585), steel);
    for (let k = 0; k < 6; k += 1) for (const dx of [-0.5, 0.5]) solid.add(turned([[0, 0.03], [0.02, 0.022], [0.028, 0]], 8).rotateX(side * Math.PI / 2).translate(-ARM.short - 0.1 + dx, -0.38 + k * 0.19, side * 0.6), finish.steel);
  }
  // The cup opens to the side the arm moves towards.
  solid.add(turned([[0, 0], [0.04, 0.26], [0.26, 0.42], [0.3, 0.42], [0.3, 0.38], [0.1, 0.22], [0.08, 0]], 20).rotateX(Math.PI).translate(CUP[0], -0.13, 0), steel);
  // The ring that the wire of the winch holds.
  solid.add(rod([4.45, 0.12, -0.12], [4.45, 0.12, 0.12], 0.05), finish.steel);
  return solid.build();
}

export function ball(): BufferGeometry {
  return new Solid().add(turned([[-0.3, 0], [-0.28, 0.12], [-0.21, 0.215], [-0.12, 0.275], [0, 0.3], [0.12, 0.275], [0.21, 0.215], [0.28, 0.12], [0.3, 0]], 20), finish.painted('#3d4244', 0.6)).build();
}

/** Drum, wire and two crank handles, turning around z. */
export function drum(): BufferGeometry {
  const solid = new Solid()
    .add(rod([0, 0, -1.25], [0, 0, 1.25], 0.07, 10), finish.steel)
    .add(rod([0, 0, -0.55], [0, 0, 0.55], 0.2, 20), steel);
  for (const z of [-0.58, 0.58]) solid.add(rod([0, 0, z - 0.03], [0, 0, z + 0.03], 0.36, 24), steel);
  for (let z = -0.45; z <= 0.46; z += 0.09) solid.add(rod([0, 0, z - 0.035], [0, 0, z + 0.035], 0.235, 14), finish.rope);
  for (const side of [-1, 1]) {
    solid.add(beam([0, 0, side * 1.22], [0, side * 0.55, side * 1.22], 0.09, 0.06), finish.painted(paint.safetyYellow, 0.4));
    solid.add(rod([0, side * 0.52, side * 1.2], [0, side * 0.52, side * 1.62], 0.05, 10), wood);
  }
  return solid.build();
}

/** The one who minds the catapult, with the balls in a rack beside them. They look along +z. */
export function crew(): BufferGeometry {
  const solid = new Solid().join(person({ jacket: '#2f6f86', bands: true, helmet: '#d9a11f', hair: '#8a5a30', long: true, skin: '#d2a083' }, { left: [[0.3, 1.17, 0], [0.2, 1.04, 0.14]], right: [[-0.36, 1.18, -0.09], [-0.2, 1.01, 0.03]], turn: 22 }));
  for (const z of [-0.14, 0.14]) solid.add(beam([-1.6, 0.1, z], [-0.55, 0.1, z], 0.08), wood);
  for (const x of [-1.55, -0.6]) solid.add(beam([x, 0.04, -0.24], [x, 0.04, 0.24], 0.08), wood);
  for (let i = 0; i < 4; i += 1) solid.join(ball().scale(0.42, 0.42, 0.42).translate(-1.45 + i * 0.25, 0.24, 0));
  return solid.build();
}

/** A floating buoy with a pole. The water line is at y = 0. */
export function spar(colour: string): BufferGeometry {
  return new Solid()
    .add(turned([[-0.3, 0], [-0.25, 0.2], [0.1, 0.24], [0.22, 0.12], [0.24, 0.045], [1.5, 0.04], [1.5, 0]], 16), finish.painted(colour, 0.3))
    .add(rod([0, 0.7, 0], [0, 0.95, 0], 0.055, 10), finish.painted(paint.white, 0.3))
    .add(turned([[-0.02, 0.215], [0.06, 0.243]], 16), finish.painted('#3a4a3a', 0.6))
    .add(turned([[1.5, 0.05], [1.54, 0.07], [1.6, 0.05], [1.62, 0]], 12), finish.painted('#f3c76a', 0))
    .build();
}

/** Floats on a line, one for each distance: large ones by the numbers. They stand at (distance, 0, 0). */
export function floats(small: readonly number[], large: readonly number[], size: number): BufferGeometry {
  const solid = new Solid();
  for (const x of small) solid.add(turned([[-0.16, 0], [-0.1, 0.13], [0, 0.17], [0.1, 0.13], [0.16, 0]], 10).translate(x, 0.02, 0), finish.painted(paint.white, 0.3));
  for (const x of large) {
    solid.add(turned([[-0.4, 0], [-0.3, 0.3], [0, 0.38], [0.2, 0.33], [0.34, 0.12], [0.36, 0.05], [1.2, 0.045], [1.2, 0]], 14).scale(size, size, size).translate(x, 0, 0), finish.painted('#b5421d', 0.35));
  }
  const all = [...small, ...large];
  if (all.length > 0) solid.add(rod([0, 0.03, 0], [Math.max(...all), 0.03, 0], 0.025, 5), finish.rope);
  return solid.build();
}

/** A flat steel raft, `long` along x and `wide` along z. Its deck is at DECK. */
export const DECK = 0.42;
export function raft(long: number, wide: number): BufferGeometry {
  const solid = new Solid()
    .add(box(long, 0.9, wide, 0.05).translate(0, DECK - 0.45, 0), finish.painted('#31383b', 0.9))
    .add(bar(long - 0.12, 0.03, wide - 0.12).translate(0, DECK + 0.01, 0), finish.painted(paint.deck, 0.8));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    solid.add(turned([[0, 0.09], [0.16, 0.06], [0.18, 0.1], [0.22, 0.1], [0.22, 0]], 10).translate(x * (long / 2 - 0.16), DECK, z * (wide / 2 - 0.16)), steel);
  }
  return solid.build();
}

/** What lies along the water between the shot and the raft: a wire with a cross-piece at each end. */
export function tape(long: number): BufferGeometry {
  const yellow = finish.painted(paint.safetyYellow, 0.15);
  return new Solid()
    .add(rod([0, 0, 0], [long, 0, 0], 0.05), yellow)
    .add(rod([0, 0, -0.35], [0, 0, 0.35], 0.05), yellow)
    .add(rod([long, 0, -0.35], [long, 0, 0.35], 0.05), yellow)
    .build();
}

/** The wire from the drum to the arm. */
export const wire = (from: readonly [number, number], to: readonly [number, number]) => (): BufferGeometry =>
  new Solid().add(cable([[...from, 0], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0], [...to, 0]], 0.035, 6), finish.steel).build();
