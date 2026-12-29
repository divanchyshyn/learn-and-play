import { MathUtils } from 'three';
import type { BufferGeometry } from 'three';
import { bar, beam, box, cable, panel, rod, skin, turned } from '../../three/shapes';
import type { Point } from '../../three/shapes';
import { finish, Solid } from '../../three/solid';

/** A bush plane on floats: 9 m long and 14 m between the wing tips, y = 0 under its keels. */

/** What is painted over when the player chooses another colour. */
export const red = finish.painted('#a32a1d', 0.2);
const cream = finish.painted('#e6dfcb', 0.2);
const black = finish.painted('#15181a', 0.25);
const aluminium = { ...finish.steel, wear: 0.2 };
const leather = { ...finish.rubber, colour: '#5d3a24' };

/** Between numbers in a table, without corners. */
function table(rows: readonly (readonly [x: number, value: number])[]): (x: number) => number {
  return (x) => {
    const i = Math.max(1, rows.findIndex(([at]) => at >= x));
    const [[x0, a], [x1, b]] = [rows[i - 1]!, rows[i]!];
    return MathUtils.lerp(a, b, MathUtils.smoothstep(x, x0, x1));
  };
}

const NOSE = 2.6;
const TAIL = -5.5;
const halfWidth = table([[TAIL, 0.1], [-3.6, 0.38], [-1.7, 0.7], [0, 0.76], [1.9, 0.72], [NOSE, 0.6]]);
const bottom = table([[TAIL, 2.78], [-3.6, 2.42], [-1.7, 2.05], [0, 1.98], [1.9, 2.02], [NOSE, 2.12]]);
const top = table([[TAIL, 3.24], [-3.6, 3.28], [-1.7, 3.5], [0, 3.5], [1.9, 3.06], [NOSE, 3]]);
/** The lower edge of the windows, and the cabin they stand round. */
const SILL = 2.92;
const CABIN = { aft: -1.7, front: 1.55, roof: 3.5 } as const;

const signed = (value: number, power: number): number => Math.sign(value) * Math.abs(value) ** power;

/** The skin between two places. `open` leaves out all that is above the windows' edge. */
function shell(from: number, to: number, open: boolean, steps: number, out = 0, low = 0): BufferGeometry {
  return skin((u, v, at) => {
    const x = from + (to - from) * u;
    const [w, b, t] = [halfWidth(x) + out, bottom(x) - out, top(x) + out];
    const [middle, half] = [(b + t) / 2, (t - b) / 2];
    // From the top, down the left side, under, and up the right side.
    const start = open ? Math.acos(signed(MathUtils.clamp((SILL - middle) / half, -1, 1), 1 / 0.72)) : 0;
    const angle = MathUtils.lerp(Math.PI * 2 - start - low, start + low, v);
    at.set(x, middle + half * signed(Math.cos(angle), 0.72), w * signed(Math.sin(angle), 0.72));
  }, steps, 24);
}

const crew: readonly Point[] = [[0.75, 2.2, 0.34], [0.75, 2.2, -0.34], [-0.5, 2.2, 0.34], [-0.5, 2.2, -0.34]];

/** The body with an open cabin: a nose, a tail, and posts for the windows. */
export function body(): BufferGeometry {
  const solid = new Solid()
    .add(shell(TAIL, CABIN.aft, false, 14), cream)
    .add(shell(CABIN.aft, CABIN.front, true, 8), cream)
    .add(shell(CABIN.front, NOSE, false, 5), cream)
    .add(shell(TAIL + 0.3, NOSE - 0.02, false, 18, 0.008, 1.95), red);
  // Floor, the wall behind the cabin and the one before the engine.
  solid.add(bar(3.2, 0.05, 1.16).translate(-0.1, 2.12, 0), aluminium);
  solid.add(box(0.05, 1.3, 1.24, 0.02).translate(CABIN.aft + 0.02, 2.82, 0), cream);
  solid.add(box(0.05, 0.84, 1.18, 0.02).translate(NOSE - 0.01, 2.56, 0), aluminium);
  solid.add(box(0.05, 0.84, 1.24, 0.02).translate(CABIN.front - 0.04, 2.56, 0), black);
  for (const side of [1, -1]) {
    const z = (x: number): number => (halfWidth(x) - 0.05) * side;
    solid.add(beam([CABIN.aft, SILL, z(CABIN.aft)], [CABIN.front, SILL, z(CABIN.front)], 0.07, 0.07), red);
    solid.add(beam([CABIN.aft, CABIN.roof, 0.6 * side], [0.75, CABIN.roof, 0.6 * side], 0.07, 0.07), cream);
    for (const x of [CABIN.aft, -0.9, 0]) solid.add(beam([x, SILL, z(x)], [x, CABIN.roof, 0.6 * side], 0.07, 0.06), cream);
    // The slanting post beside the windscreen.
    solid.add(beam([CABIN.front, SILL + 0.1, z(CABIN.front)], [0.75, CABIN.roof, 0.6 * side], 0.07, 0.06), cream);
    // A door with its handle.
    solid.add(bar(0.02, 0.78, 0.02).translate(-0.86, 2.5, (halfWidth(-0.9) + 0.004) * side), black);
    solid.add(bar(0.02, 0.78, 0.02).translate(-0.04, 2.5, (halfWidth(0) + 0.004) * side), black);
    solid.add(bar(0.16, 0.03, 0.05).translate(-0.7, 2.68, (halfWidth(-0.7) + 0.01) * side), aluminium);
  }
  for (const x of [CABIN.aft, -0.5, 0.75]) solid.add(beam([x, CABIN.roof, -0.62], [x, CABIN.roof, 0.62], 0.07, 0.07), cream);
  return solid.build();
}

const FLOAT = 1.55;
/** Two floats, each with the struts that carry the body. */
export function floats(): BufferGeometry {
  const solid = new Solid();
  const [aft, bow] = [-3.7, 3.5];
  for (const side of [1, -1]) {
    const hull = (upper: boolean) => skin((u, v, at) => {
      const x = MathUtils.lerp(aft, bow, u);
      const w = 0.44 * Math.min(1, (1 - u) * 6.5) ** 0.5 * (0.55 + 0.45 * Math.min(1, u * 2.6));
      const step = u > 0.47 ? 0 : 0.1;
      const keel = 0.03 + step + 0.62 * Math.max(0, (u - 0.72) / 0.28) ** 2 + 0.34 * Math.max(0, (0.47 - u) / 0.47);
      const chine = keel + 0.24 * (1 - 0.4 * u);
      const deck = 0.86 + 0.1 * u;
      const line: [number, number][] = upper ? [[w, chine], [w * 0.96, deck - 0.06], [w * 0.7, deck], [-w * 0.7, deck], [-w * 0.96, deck - 0.06], [-w, chine]] : [[-w, chine], [-w * 0.5, (chine + keel) / 2 - 0.02], [0, keel], [w * 0.5, (chine + keel) / 2 - 0.02], [w, chine]];
      const k = Math.min(line.length - 2, Math.floor(v * (line.length - 1)));
      const part = v * (line.length - 1) - k;
      at.set(x, MathUtils.lerp(line[k]![1], line[k + 1]![1], part), FLOAT * side + MathUtils.lerp(line[k]![0], line[k + 1]![0], part));
    }, 24, upper ? 10 : 4);
    solid.add(hull(true), cream).add(hull(false), red);
    solid.add(box(0.05, 0.46, 0.44, 0.02).translate(aft + 0.02, 0.66, FLOAT * side), red);
    solid.add(bar(4.2, 0.012, 0.42).translate(-0.1, 0.925, FLOAT * side), black);
    solid.add(rod([bow - 0.1, 0.74, FLOAT * side], [bow + 0.07, 0.76, FLOAT * side], 0.1, 10), finish.rubber);
    for (const x of [-1.25, 1.35]) {
      const foot: Point = [x, 0.9, FLOAT * side];
      solid.add(rod(foot, [x * 0.96, 2.3, (halfWidth(x) - 0.03) * side], 0.055, 10), cream);
      solid.add(box(0.26, 0.08, 0.2, 0.02).translate(x, 0.93, FLOAT * side), aluminium);
    }
    solid.add(rod([-1.2, 0.95, FLOAT * side], [1.25, 2.26, (halfWidth(1.3) - 0.03) * side], 0.035, 8), cream);
    // Cleats to moor with.
    for (const x of [-2.6, 2.4]) solid.add(rod([x - 0.1, 1.0, FLOAT * side], [x + 0.1, 1.0, FLOAT * side], 0.02, 6), aluminium).add(rod([x, 0.88, FLOAT * side], [x, 1.0, FLOAT * side], 0.02, 6), aluminium);
  }
  return solid.build();
}
export const FLOAT_TOPS: readonly Point[] = [1, -1].flatMap((side): Point[] => [-2.6, 2.4].map((x) => [x, 1.02, FLOAT * side]));

/** The middle of the engine and the propeller. */
const AXIS = 2.56;
export function engine(): BufferGeometry {
  const solid = new Solid()
    .add(turned([[NOSE, 0], [NOSE, 0.3], [2.98, 0.3], [3.12, 0.16], [3.32, 0.1], [3.32, 0]], 18).rotateZ(-Math.PI / 2).translate(0, AXIS, 0), finish.darkSteel);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const to = (x: number, r: number): Point => [x, AXIS + c * r, s * r];
    solid.add(rod(to(2.86, 0.26), to(2.86, 0.56), 0.085, 10), aluminium);
    for (const r of [0.34, 0.4, 0.46]) solid.add(rod(to(2.86, r), to(2.86, r + 0.02), 0.105, 10), finish.darkSteel);
    solid.add(rod(to(3.02, 0.24), to(2.95, 0.56), 0.016, 5), aluminium);
    solid.add(cable([to(2.86, 0.52), to(2.72, 0.5), to(2.66, 0.38)], 0.03, 5, 5), finish.bronze);
  }
  return solid.build();
}
export const ENGINE_TOP: Point = [2.86, AXIS + 0.55, 0];

export function cowling(): BufferGeometry {
  const ring = turned([[2.62, 0.64], [3.05, 0.68], [3.24, 0.64], [3.3, 0.57], [3.26, 0.53], [3.1, 0.58], [2.64, 0.6]], 32).rotateZ(-Math.PI / 2).translate(0, AXIS, 0);
  const solid = new Solid().add(ring, red);
  // The exhaust, under the right side.
  solid.add(cable([[2.75, AXIS - 0.52, 0.3], [2.5, AXIS - 0.62, 0.4], [2.1, AXIS - 0.68, 0.46]], 0.06, 10, 8), finish.darkSteel);
  return solid.build();
}
export const COWLING_TOPS: readonly Point[] = [-0.3, 0.3].map((z) => [2.95, AXIS + Math.sqrt(0.67 ** 2 - z ** 2), z]);

export const PROPELLER: Point = [3.42, AXIS, 0];
/** Around the x axis, with its hub at 0. */
export function propeller(): BufferGeometry {
  const solid = new Solid().add(turned([[-0.12, 0], [-0.12, 0.13], [0.06, 0.14], [0.22, 0.08], [0.28, 0]], 18).rotateZ(-Math.PI / 2), aluminium);
  const blade = (from: number, to: number) => skin((u, v, at) => {
    const r = MathUtils.lerp(from, to, u);
    const a = v * Math.PI * 2;
    const chord = 0.1 * Math.min(1, 0.4 + r) * (r > 1.18 ? 0.8 : 1);
    const twist = 1.05 - r * 0.55;
    const [c, d] = [Math.cos(a) * chord, Math.sin(a) * 0.016];
    at.set(c * Math.cos(twist) + d, r, c * Math.sin(twist));
  }, to > 1.2 ? 2 : 6, 8);
  for (let i = 0; i < 3; i += 1) {
    const turn = (i / 3) * Math.PI * 2;
    solid.add(blade(0.1, 1.06).rotateX(turn), black).add(blade(1.06, 1.25).rotateX(turn), finish.painted('#cf8d14', 0.1));
  }
  return solid.build();
}

export function seats(): BufferGeometry {
  const solid = new Solid();
  for (const [x, y, z] of crew) {
    solid.add(box(0.46, 0.12, 0.42, 0.04).translate(x, y + 0.26, z), leather);
    solid.add(box(0.12, 0.62, 0.42, 0.04).rotateZ(0.16).translate(x - 0.26, y + 0.56, z), leather);
    solid.add(box(0.09, 0.16, 0.24, 0.03).translate(x - 0.34, y + 0.92, z), leather);
    for (const dz of [-0.15, 0.15]) solid.add(rod([x, y - 0.04, z + dz], [x, y + 0.22, z + dz], 0.02, 6), aluminium);
  }
  // Rails on the floor, that hold them all.
  for (const z of [0.19, 0.49]) for (const side of [1, -1]) solid.add(bar(1.8, 0.03, 0.04).translate(0.12, 2.17, z * side), aluminium);
  for (const x of [-0.6, 0.6]) solid.add(bar(0.05, 0.03, 1).translate(x, 2.17, 0), aluminium);
  return solid.build();
}
export const SEAT_TOPS: readonly Point[] = crew.map(([x, y, z]) => [x - 0.34, y + 0.98, z]);

export function instruments(): BufferGeometry {
  const x = CABIN.front - 0.12;
  const solid = new Solid().add(box(0.12, 0.4, 1.16, 0.03).translate(x, 2.88, 0), black);
  [[0.42, 2.97], [0.24, 2.97], [0.42, 2.8], [0.24, 2.8], [-0.24, 2.97], [-0.42, 2.97], [-0.24, 2.8], [-0.42, 2.8]].forEach(([z, y]) => {
    solid.add(rod([x - 0.055, y!, z!], [x - 0.075, y!, z!], 0.07, 14), cream);
    solid.add(beam([x - 0.078, y!, z!], [x - 0.078, y! + 0.05, z! + 0.02], 0.012, 0.012), red);
  });
  for (const side of [1, -1]) {
    // The control wheels.
    solid.add(rod([x - 0.02, 2.72, 0.34 * side], [x - 0.32, 2.78, 0.34 * side], 0.022, 8), aluminium);
    solid.add(cable(Array.from({ length: 9 }, (_, i): Point => { const a = Math.PI * (-0.2 + (i / 8) * 1.4); return [x - 0.33, 2.78 - Math.sin(a) * 0.13 + 0.06, 0.34 * side + Math.cos(a) * 0.14]; }), 0.018, 14, 6), black);
    solid.add(rod([x - 0.33, 2.8, 0.34 * side - 0.13], [x - 0.33, 2.8, 0.34 * side + 0.13], 0.016, 6), black);
  }
  return solid.build();
}
export const PANEL_TOPS: readonly Point[] = [0.4, -0.4].map((z) => [CABIN.front - 0.12, 3.08, z]);

export function windows(): BufferGeometry {
  const solid = new Solid();
  const [low, high] = [SILL + 0.02, CABIN.roof - 0.02];
  for (const side of [1, -1]) {
    const at = (x: number, y: number): Point => {
      const f = (y - SILL) / (CABIN.roof - SILL);
      return [x, y, side * (MathUtils.lerp(halfWidth(x) - 0.05, 0.6, f) + 0.012)];
    };
    const pane = (a: Point, b: Point, c: Point, d: Point) => solid.add(panel(side > 0 ? [a, b, c, d] : [b, a, d, c], 0.015), finish.glass);
    pane(at(CABIN.aft + 0.04, low), at(-0.94, low), at(-0.94, high), at(CABIN.aft + 0.04, high));
    pane(at(-0.86, low), at(-0.04, low), at(-0.04, high), at(-0.86, high));
    pane(at(0.04, low), at(CABIN.front - 0.04, low + 0.08), at(0.72, high), at(0.04, high));
  }
  // The windscreen, in two halves.
  for (const [z0, z1] of [[0.62, 0.02], [-0.02, -0.62]] as const) {
    solid.add(panel([[CABIN.front, SILL + 0.1, z0], [CABIN.front, SILL + 0.1, z1], [0.77, high, z1 * 0.95], [0.77, high, z0 * 0.95]], 0.015), finish.glass);
  }
  solid.add(beam([CABIN.front + 0.01, SILL + 0.08, 0], [0.76, CABIN.roof, 0], 0.05, 0.05), cream);
  // The frame that holds them all together.
  solid.add(beam([CABIN.front, SILL + 0.1, -0.68], [CABIN.front, SILL + 0.1, 0.68], 0.05, 0.05), cream);
  solid.add(beam([0.76, CABIN.roof, -0.62], [0.76, CABIN.roof, 0.62], 0.05, 0.05), cream);
  for (const side of [1, -1]) solid.add(beam([CABIN.aft, CABIN.roof - 0.01, 0.62 * side], [0.76, CABIN.roof - 0.01, 0.62 * side], 0.04, 0.04), cream);
  return solid.build();
}
export const WINDOW_TOPS: readonly Point[] = [-1.5, 0.7].flatMap((x): Point[] => [0.6, -0.6].map((z) => [x, CABIN.roof + 0.02, z]));

const SPAN = 7;
const WING = { y: 3.66, front: 1.15, hinge: -0.12, back: -0.5 } as const;
/** The profile of a wing: round and thick in front, thin behind, and round at the tips. */
function foil(front: number, back: number, z0: number, z1: number, y: number, thick: number): BufferGeometry {
  return skin((u, v, at) => {
    const z = MathUtils.lerp(z0, z1, u);
    const end = Math.max(0, (Math.abs(z) - (SPAN - 0.35)) / 0.35);
    const thin = Math.sqrt(1 - Math.min(1, end) ** 2 * 0.92);
    const a = v * Math.PI * 2;
    const c = (1 - Math.cos(a)) / 2;
    const t = 1.45 * thick * Math.sqrt(c) * (1 - c) ** 0.8;
    at.set(MathUtils.lerp(front, back, c), y + (Math.sin(a) >= 0 ? -t * 0.45 : t) * thin, z);
  }, 16, 18);
}

/** One long wing over the cabin, with a strut on each side. */
export function wing(): BufferGeometry {
  const solid = new Solid();
  solid.add(foil(WING.front, WING.back + 0.2, -SPAN, SPAN, WING.y, 0.24), cream);
  for (const side of [1, -1]) {
    solid.add(foil(WING.front + 0.004, WING.back + 0.196, Math.min(5.5 * side, 6.4 * side), Math.max(5.5 * side, 6.4 * side), WING.y, 0.252), red);
    for (const [x, foot] of [[0.62, 0.75], [0.1, 0.35]] as const) {
      solid.add(rod([foot, 2.32, (halfWidth(foot) - 0.04) * side], [x, WING.y - 0.06, 3.5 * side], 0.045, 8), red);
    }
    solid.add(box(0.72, 0.05, 0.14, 0.02).translate(0.36, WING.y - 0.09, 3.5 * side), aluminium);
  }
  // Where it rests on the cabin.
  solid.add(box(1.5, 0.12, 1.2, 0.03).translate(0.1, 3.58, 0), cream);
  return solid.build();
}
export const WING_TOPS: readonly Point[] = [2.6, -2.6].map((z) => [0.6, WING.y + 0.145, z]);

export function flaps(): BufferGeometry {
  const solid = new Solid();
  for (const side of [1, -1]) {
    for (const [near, far, tint] of [[0.75, 3.4, cream], [3.5, 6.3, red]] as const) {
      const [a, b] = side > 0 ? [near, far] : [-far, -near];
      solid.add(panel([[-0.24, WING.y + 0.07, a], [-0.24, WING.y + 0.07, b], [-0.72, WING.y - 0.01, b], [-0.72, WING.y - 0.01, a]], -0.03), tint);
      solid.add(panel([[-0.24, WING.y - 0.02, b], [-0.24, WING.y - 0.02, a], [-0.72, WING.y - 0.02, a], [-0.72, WING.y - 0.02, b]], -0.03), tint);
      solid.add(rod([-0.26, WING.y + 0.03, a], [-0.26, WING.y + 0.03, b], 0.05, 8), tint);
    }
  }
  return solid.build();
}
export const FLAP_TOPS: readonly Point[] = [1, -1].flatMap((side): Point[] => [2, 4.9].map((z) => [-0.26, WING.y + 0.08, z * side]));

/** A flat tail surface with a round edge, from an outline. */
function fan(solid: Solid, line: readonly (readonly [number, number])[], place: (a: number, b: number, side: number) => Point, tint: typeof red): void {
  for (const side of [1, -1]) {
    for (let i = 1; i < line.length - 1; i += 1) {
      const three = [line[0]!, line[i]!, line[i + 1]!].map(([a, b]) => place(a, b, side)) as [Point, Point, Point];
      const [p, q, r] = side > 0 ? three : [three[0], three[2], three[1]];
      solid.add(panel([p, q, r, r], 0.001), tint);
    }
  }
}

export function tailplane(): BufferGeometry {
  const solid = new Solid();
  const y = 3.12;
  for (const half of [1, -1]) {
    // Fixed in front, moving behind.
    const front = [[-4.45, 0.12], [-5.15, 0.12], [-5.15, 2.2], [-4.9, 2.2], [-4.68, 2.0]] as const;
    const back = [[-5.2, 0.2], [-5.62, 0.3], [-5.66, 1.9], [-5.5, 2.14], [-5.2, 2.2]] as const;
    for (const [line, tint] of [[front, cream], [back, red]] as const) {
      fan(solid, line, (x, z, side) => [x, y + 0.035 * side, z * half], half > 0 ? tint : tint);
      fan(solid, [...line].reverse(), (x, z, side) => [x, y + 0.034 * side, z * half], tint);
      line.forEach(([x, z], i) => {
        const [x2, z2] = line[(i + 1) % line.length]!;
        solid.add(rod([x, y, z * half], [x2, y, z2 * half], 0.036, 6), tint);
      });
    }
    solid.add(rod([-4.7, 2.62, 0.18 * half], [-4.9, y - 0.02, 1.2 * half], 0.02, 6), aluminium);
  }
  solid.add(rod([-5.18, y, -2.1], [-5.18, y, 2.1], 0.03, 8), aluminium);
  return solid.build();
}
export const TAIL_TOPS: readonly Point[] = [1.3, -1.3].map((z) => [-5.18, 3.16, z]);

export const FIN_TOP: Point = [-5.2, 4.74, 0];
export function fin(): BufferGeometry {
  const solid = new Solid();
  const front = [[-3.7, 3.24], [-5.16, 3.2], [-5.16, 4.7], [-4.92, 4.68], [-4.6, 4.3]] as const;
  const back = [[-5.22, 2.86], [-5.74, 2.98], [-5.86, 3.6], [-5.78, 4.4], [-5.56, 4.66], [-5.22, 4.72]] as const;
  for (const [line, tint] of [[front, cream], [back, red]] as const) {
    fan(solid, line, (x, y, side) => [x, y, -0.035 * side], tint);
    fan(solid, [...line].reverse(), (x, y, side) => [x, y, -0.034 * side], tint);
    line.forEach(([x, y], i) => {
      const [x2, y2] = line[(i + 1) % line.length]!;
      solid.add(rod([x, y, 0], [x2, y2, 0], 0.036, 6), tint);
    });
  }
  solid.add(rod([-5.19, 2.9, 0], [-5.19, 4.72, 0], 0.03, 8), aluminium);
  return solid.build();
}

/** Small rudders behind the floats, for steering slowly. */
export function rudders(): BufferGeometry {
  const solid = new Solid();
  for (const side of [1, -1]) {
    const z = FLOAT * side;
    solid.add(rod([-3.78, 0.28, z], [-3.78, 0.98, z], 0.03, 8), aluminium);
    solid.add(bar(0.3, 0.52, 0.03).translate(-3.96, 0.5, z), red);
    for (const y of [0.4, 0.62]) solid.add(bar(0.14, 0.04, 0.09).translate(-3.72, y, z), aluminium);
    solid.add(rod([-3.78, 0.95, z], [-3.4, 0.99, z], 0.012, 5), aluminium);
  }
  return solid.build();
}
export const RUDDER_TOPS: readonly Point[] = [1, -1].map((side) => [-3.78, 0.98, FLOAT * side]);

export function antenna(): BufferGeometry {
  const foot = WING.y + 0.12;
  return new Solid()
    .add(turned([[0, 0.09], [0.04, 0.06], [0.05, 0]], 12).translate(0.2, foot, 0), aluminium)
    .add(rod([0.2, foot, 0], [0.05, foot + 0.75, 0], 0.02, 8), black)
    .add(rod([0.05, foot + 0.72, 0], FIN_TOP, 0.009, 5), finish.steel)
    .build();
}
export const ANTENNA_TOPS: readonly Point[] = [[0.05, WING.y + 0.87, 0], [-2.6, 4.63, 0]];

export const LIGHTS: readonly { at: Point; colour: string }[] = [
  { at: [0.55, WING.y + 0.02, SPAN + 0.03], colour: '#35d07a' },
  { at: [0.55, WING.y + 0.02, -SPAN - 0.03], colour: '#ff4a35' },
  { at: [FIN_TOP[0], FIN_TOP[1] + 0.09, 0], colour: '#ff5a3c' },
  { at: [1.14, WING.y + 0.02, 1.7], colour: '#ffeccb' },
  { at: [1.14, WING.y + 0.02, -1.7], colour: '#ffeccb' },
];
export function lights(): BufferGeometry {
  const solid = new Solid();
  for (const { at, colour } of LIGHTS) {
    solid.add(turned([[-0.08, 0], [-0.08, 0.08], [-0.03, 0.08], [0.04, 0.06], [0.08, 0]], 12).translate(...at), finish.painted(colour, 0));
    solid.add(turned([[-0.1, 0], [-0.1, 0.09], [-0.05, 0.09], [-0.05, 0]], 12).translate(...at), black);
  }
  return solid.build();
}
export const LIGHT_TOPS: readonly Point[] = LIGHTS.map(({ at: [x, y, z] }) => [x, y + 0.08, z]);

/** A wagon on the rails of the slip, with pads under the body and boards under the keels. */
export function cradle(): BufferGeometry {
  const solid = new Solid();
  const green = finish.painted('#3d5a4e', 0.8);
  for (const z of [-1.9, 1.9]) {
    solid.add(beam([-3.2, -0.62, z], [3.2, -0.62, z], 0.34, 0.3), green);
    for (const x of [-2.6, -0.9, 0.9, 2.6]) solid.add(rod([x, -0.92, z - 0.09], [x, -0.92, z + 0.09], 0.2, 14), finish.darkSteel);
  }
  for (const x of [-2, 0, 2]) solid.add(beam([x, -0.36, -2.2], [x, -0.36, 2.2], 0.24, 0.24), green);
  for (const z of [-FLOAT, FLOAT]) solid.add(box(4.6, 0.26, 0.5, 0.02).translate(0.2, -0.11, z), finish.timber);
  for (const x of [-1.9, 1.9]) {
    solid.add(beam([x, -0.3, -0.5], [x, bottom(x) - 0.14, -0.3], 0.12, 0.12), green);
    solid.add(beam([x, -0.3, 0.5], [x, bottom(x) - 0.14, 0.3], 0.12, 0.12), green);
    solid.add(beam([x, 0.8, -0.42], [x, 0.8, 0.42], 0.08, 0.08), green);
    solid.add(box(0.4, 0.16, 0.86, 0.03).translate(x, bottom(x) - 0.07, 0), finish.rubber);
  }
  return solid.build();
}

/** How deep the floats lie. */
export const WATERLINE = 0.5;
