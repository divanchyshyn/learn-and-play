import type { BufferGeometry } from 'three';
import { finish, Solid } from '../../three';
import type { Point } from '../../three';
import { bar, beam, box, cable, outline, panel, pipe, rod, turned, walls } from '../../three/shapes';

/**
 * The bridge of the survey boat. What lies on the sloping desk is measured from the middle of the chart, which is 1 m wide:
 * x to the right, y up along the desk, and z out of it.
 */

/** The middle of the sonar screen on the desk, and its width. */
export const SCREEN = { y: 0.755, wide: 0.92, high: 0.4 } as const;
/** The upper edge of the desk. */
export const DESK_TOP = 1;

const brass = finish.bronze;
const dark = finish.painted('#20282b', 0.35);
const grey = finish.painted('#4c5a5b', 0.4);
const cream = finish.painted('#cfcbb9', 0.35);
const black = finish.painted('#101416', 0.15);
const white = finish.painted('#dcdcd2', 0.35);
const wood = { ...finish.timber, colour: '#6b4526', roughness: 0.45, wear: 0.4 };
const face = finish.painted('#e6dfc9', 0.1);
const red = finish.painted('#a5301e', 0.3);

/** Turned about the line out of the desk. */
const round = (profile: readonly (readonly [number, number])[], [x, y, z]: Point, segments = 28): BufferGeometry => turned(profile, segments).rotateX(Math.PI / 2).translate(x, y, z);

const screws = (solid: Solid, wide: number, high: number, [x, y, z]: Point): void => {
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) solid.add(round([[0, 0.009], [0.004, 0.009], [0.006, 0.006], [0.006, 0]], [x + sx * wide, y + sy * high, z], 8), finish.steel);
};

function gauge(solid: Solid, x: number, y: number, radius: number, needle: number): void {
  solid.add(round([[0, radius * 1.15], [0.02, radius * 1.15], [0.028, radius], [0.016, radius * 0.94]], [x, y, 0], 32), brass);
  solid.add(round([[0.014, radius * 0.96], [0.014, 0]], [x, y, 0], 32), face);
  for (let i = 0; i < 11; i += 1) {
    const turn = Math.PI * (1.25 - (i / 10) * 1.5);
    solid.add(beam([x + Math.cos(turn) * radius * 0.72, y + Math.sin(turn) * radius * 0.72, 0.015], [x + Math.cos(turn) * radius * 0.88, y + Math.sin(turn) * radius * 0.88, 0.015], i % 5 ? 0.0025 : 0.005, 0.002), black);
  }
  solid.add(beam([x - Math.cos(needle) * radius * 0.2, y - Math.sin(needle) * radius * 0.2, 0.018], [x + Math.cos(needle) * radius * 0.74, y + Math.sin(needle) * radius * 0.74, 0.018], 0.006, 0.003), red);
  solid.add(round([[0.014, 0.009], [0.022, 0.007], [0.022, 0]], [x, y, 0], 12), black);
}

/** Everything on the desk that stands still. */
export function desk(): BufferGeometry {
  const solid = new Solid();
  solid.add(box(2.7, 1.72, 0.06, 0.02).translate(0, DESK_TOP - 0.86, -0.07), grey);
  // The chart lies on a board of varnished wood.
  solid.add(box(1.11, 1.09, 0.04, 0.012).translate(0, 0, -0.026), wood);
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) {
    solid.add(box(0.05, 0.05, 0.008, 0.003).translate(x * 1.03, y * 1.03, 0.004), brass);
  }

  // The sonar, in a housing of its own.
  const { y, wide, high } = SCREEN;
  solid.add(box(wide + 0.1, high + 0.075, 0.07, 0.02).translate(0, y, -0.01), dark);
  for (const side of [-1, 1]) {
    solid.add(box(0.028, high + 0.05, 0.03, 0.008).translate(side * (wide / 2 + 0.02), y, 0.026), black);
    solid.add(box(wide + 0.05, 0.022, 0.03, 0.008).translate(0, y + side * (high / 2 + 0.015), 0.026), black);
  }
  screws(solid, wide / 2 + 0.038, high / 2 + 0.024, [0, y, 0.025]);

  // To the left: gauges, and the radio with its handset.
  solid.add(box(0.62, 1.44, 0.03, 0.012).translate(-0.94, 0.19, -0.03), dark);
  for (const [gx, gy, needle] of [[-1.08, 0.72, 2.1], [-0.8, 0.72, 1.1], [-1.08, 0.42, 0.4], [-0.8, 0.42, 1.9]] as const) gauge(solid, gx, gy, 0.1, needle);
  solid.add(box(0.5, 0.2, 0.07, 0.014).translate(-0.94, 0.14, 0.01), black);
  for (let i = 0; i < 9; i += 1) solid.add(bar(0.17, 0.006, 0.004).translate(-1.07, 0.08 + i * 0.015, 0.046), grey);
  for (const [kx, r] of [[-0.9, 0.022], [-0.83, 0.022], [-0.75, 0.03]] as const) {
    solid.add(round([[0, r], [0.022, r * 0.88], [0.024, 0]], [kx, 0.1, 0.045], 16), grey);
    solid.add(bar(0.004, r, 0.003).translate(kx, 0.1 + r * 0.4, 0.07), white);
  }
  solid.add(box(0.07, 0.24, 0.05, 0.02).translate(-0.94, -0.2, 0.02), black).add(box(0.08, 0.075, 0.07, 0.022).translate(-0.94, -0.1, 0.03), black).add(box(0.08, 0.075, 0.07, 0.022).translate(-0.94, -0.3, 0.03), black);
  solid.add(cable(Array.from({ length: 60 }, (_, i): Point => [-0.94 + Math.cos(i * 1.6) * 0.016 + 0.13 * Math.sin((i / 59) * Math.PI), -0.32 + (i / 59) * 0.36, 0.03 + Math.sin(i * 1.6) * 0.016]), 0.005, 240, 5), black);

  // To the right: the throttle, and a row of switches under their lamps.
  solid.add(box(0.62, 1.44, 0.03, 0.012).translate(0.94, 0.19, -0.03), dark);
  gauge(solid, 0.94, 0.68, 0.15, 1.2);
  for (let i = 0; i < 5; i += 1) {
    const sx = 0.74 + i * 0.1;
    solid.add(round([[0, 0.016], [0.006, 0.016], [0.01, 0.01]], [sx, 0.36, -0.014], 12), finish.steel);
    solid.add(rod([sx, 0.36, -0.01], [sx, 0.36 + (i % 3 ? 0.018 : -0.018), 0.035], 0.006, 8), finish.steel);
  }
  solid.add(box(0.2, 0.36, 0.06, 0.02).translate(0.94, 0, 0), black);
  for (const side of [-0.045, 0.045]) {
    solid.add(bar(0.014, 0.28, 0.004).translate(0.94 + side, 0, 0.031), finish.steel);
    solid.add(beam([0.94 + side, side, 0.02], [0.94 + side, side + 0.05, 0.15], 0.012, 0.02), finish.steel);
    solid.add(rod([0.94 + side - 0.032, side + 0.055, 0.16], [0.94 + side + 0.032, side + 0.055, 0.16], 0.019, 14), red);
  }
  // A pencil and a parallel ruler, held by a rail.
  solid.add(box(0.5, 0.02, 0.05, 0.006).translate(0.94, -0.36, 0.005), wood);
  solid.add(rod([0.74, -0.335, 0.02], [1.02, -0.335, 0.02], 0.0075, 6), finish.painted('#c08a2c', 0.2));
  solid.add(box(0.42, 0.045, 0.006, 0.002).translate(0.95, -0.3, 0.0), brass);
  return solid.build();
}
/** Where the lamps over the switches are. */
export const LAMPS: readonly Point[] = Array.from({ length: 5 }, (_, i) => [0.74 + i * 0.1, 0.43, 0] as const);

/** The front of the wheelhouse, with its windows, and the bow outside. Measured from the middle of the chart, but standing straight: z is towards the player. */
export function wheelhouse(): BufferGeometry {
  const solid = new Solid();
  const z = -0.72;
  solid.add(box(6, 1.9, 0.08, 0.02).translate(0, -0.12, z), cream);
  solid.add(box(6, 0.05, 0.34, 0.015).translate(0, 0.84, z + 0.1), wood);
  for (const x of [-1.9, -0.64, 0.64, 1.9]) solid.add(box(0.075, 1.7, 0.09, 0.02).translate(x, 1.6, z), cream).add(box(0.02, 1.7, 0.02, 0.004).translate(x - 0.05, 1.6, z + 0.03), black).add(box(0.02, 1.7, 0.02, 0.004).translate(x + 0.05, 1.6, z + 0.03), black);

  // The bow rises towards the stem, with a rail around it and a light on a mast.
  const edge = (t: number): Point => [2.6 * Math.sqrt(1 - t ** 1.7), -0.55 + 0.75 * t * t, -3 - 9 * t];
  const steps = Array.from({ length: 13 }, (_, i) => i / 12);
  for (const side of [1, -1]) {
    const at = (t: number, up = 0, inwards = 0): Point => {
      const [x, y, far] = edge(t);
      return [side * Math.max(0, x - inwards), y + up, far];
    };
    for (let i = 1; i < steps.length; i += 1) {
      const [a, b] = [steps[i - 1]!, steps[i]!];
      const corners = [at(a, -0.6), at(b, -0.6), at(b), at(a)] as const;
      solid.add(panel(side > 0 ? corners : [corners[1], corners[0], corners[3], corners[2]], 0.05), white);
      if (i < 12) solid.add(rod(at(b, 0, 0.05), at(b, 0.45, 0.08), 0.02, 6), white);
    }
    solid.add(cable(steps.map((t) => at(t)), 0.045, 48, 6), finish.painted('#17405c', 0.3));
    for (const up of [0.24, 0.46]) solid.add(cable(steps.map((t) => at(t, up, 0.08)), 0.018, 48, 6), white);
  }
  solid.add(rod([0, -0.9, -9.5], [0, 2.3, -9.5], 0.05, 12), white).add(beam([-0.5, 1.7, -9.5], [0.5, 1.7, -9.5], 0.05), white);
  solid.add(turned([[0, 0.07], [0.02, 0.09], [0.16, 0.08], [0.2, 0.03], [0.2, 0]], 14).translate(0, 2.3, -9.5), black);
  for (const side of [-1, 1]) solid.add(rod([side * 0.5, 1.7, -9.5], [side * 0.5, -0.1, -9], 0.008, 5), finish.rope);
  return solid.build();
}

/** The boat as it stands on the chart: 1 long, with the bow along +x and its deck towards the player. */
export function token(): BufferGeometry {
  const solid = new Solid();
  const hull = finish.painted('#1d5f8c', 0.1);
  solid.add(walls([{ y: 0, line: outline(-0.46, 0.44, 0.15, 0.14, 0.04) }, { y: 0.09, line: outline(-0.5, 0.5, 0.18, 0.175, 0.05) }]), hull);
  solid.add(walls([{ y: 0.09, line: outline(-0.47, 0.46, 0.15, 0.145, 0.04) }, { y: 0.096, line: outline(-0.47, 0.46, 0.15, 0.145, 0.04) }]), finish.painted('#c9c4b2', 0.15));
  solid.add(box(0.3, 0.12, 0.24, 0.02).translate(0.06, 0.155, 0), white).add(box(0.17, 0.09, 0.2, 0.02).translate(0.1, 0.25, 0), white);
  solid.add(box(0.012, 0.045, 0.17, 0.004).translate(0.187, 0.26, 0), black).add(box(0.19, 0.015, 0.22, 0.006).translate(0.1, 0.3, 0), red);
  solid.add(rod([0.04, 0.3, 0], [0.04, 0.42, 0], 0.01, 8), white);
  solid.add(pipe([[-0.4, 0.09, -0.11], [-0.47, 0.3, -0.11], [-0.47, 0.3, 0.11], [-0.4, 0.09, 0.11]], 0.016, 0.03), finish.painted('#d98e16', 0.2));
  solid.add(rod([-0.24, 0.13, -0.06], [-0.24, 0.13, 0.06], 0.04, 12), finish.steel);
  return solid.build().rotateX(Math.PI / 2);
}

/** What is moved to choose a place: a ring of brass with a red inner edge and sights. 1 across. */
export function sight(): BufferGeometry {
  const solid = new Solid();
  solid.add(round([[0, 0.5], [0.05, 0.5], [0.075, 0.47], [0.05, 0.43], [0, 0.42]], [0, 0, 0], 48), brass);
  solid.add(round([[0.03, 0.43], [0.045, 0.42], [0.03, 0.375], [0, 0.37]], [0, 0, 0], 48), finish.painted('#c8281a', 0.05));
  for (let i = 0; i < 4; i += 1) {
    const [x, y] = [Math.round(Math.cos((i * Math.PI) / 2)), Math.round(Math.sin((i * Math.PI) / 2))];
    solid.add(beam([x * 0.4, y * 0.4, 0.025], [x * 0.16, y * 0.16, 0.025], 0.035, 0.02), finish.painted('#c8281a', 0.05));
  }
  return solid.build();
}

/** A buoy on the chart, with room for its number. 1 across. */
export const buoy = (): BufferGeometry => new Solid()
  .add(round([[0, 0.44], [0.07, 0.44], [0.1, 0.41], [0.1, 0.36]], [0, 0, 0], 40), dark)
  .add(round([[0.095, 0.37], [0.095, 0]], [0, 0, 0], 40), finish.painted('#ffcf3e', 0.05))
  .build();
