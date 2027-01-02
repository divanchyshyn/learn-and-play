import { BoxGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, paint, placed, quayEdge, quayTyre, Solid } from '../../three';
import type { Point } from '../../three';
import { DRIVE, person, SIGNAL } from '../../three/life/people';
import { bar, beam, box, cable, pipe, rod, skin, turned } from '../../three/shapes';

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

/** Planks are never quite the same. */
const BOARDS = ['#8a6d4c', '#7d6345', '#957750', '#85694a'] as const;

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
    for (let k = 0; k < planks; k += 1) {
      const x = from + 0.02 + (long * (k + 0.5)) / planks;
      solid.add(bar((long / planks) * 0.92, 0.1, WIDE - 0.1).translate(x, -0.05, 0), { ...finish.timber, colour: BOARDS[(k * 5 + i * 2) % BOARDS.length]! });
      // Two bolts through each plank into the beams.
      for (const z of [-1.35, 1.35]) solid.add(bar(0.05, 0.012, 0.05).translate(x, 0.004, z), steel);
    }
    from += length;
    // Splice plates with bolts where two beams meet.
    if (i < lengths.length - 1) {
      for (const z of [-1.35, 1.35]) {
        solid.add(bar(0.5, 0.4, 0.14).translate(from, -DEEP / 2 - 0.05, z), steel);
        for (const dx of [-0.18, -0.07, 0.07, 0.18]) for (const dy of [-0.13, 0, 0.13]) solid.add(rod([from + dx, -DEEP / 2 - 0.05 + dy, z + Math.sign(z) * 0.07], [from + dx, -DEEP / 2 - 0.05 + dy, z + Math.sign(z) * 0.095], 0.022, 6), finish.steel);
      }
    }
  });
  return solid.build();
}

/**
 * Beams side by side under one deck, `long` metres. There is room for `fits` of them: more stick out towards the player. Too few
 * give way under the load, `bend` metres in the middle.
 */
export function sideBySide(count: number, long: number, { fits = count, bend = 0, deck = true }: { fits?: number; bend?: number; deck?: boolean } = {}): BufferGeometry {
  const solid = new Solid();
  const apart = Math.min(0.55, (WIDE - 0.5) / Math.max(1, fits - 1));
  const flange = Math.min(0.24, apart * 0.8);
  const sag = (x: number): number => -bend * Math.sin((Math.PI * x) / long);
  /** As long as the bridge, and bent with it. */
  const along = (y: number, high: number, wide: number, z: number): BufferGeometry => {
    const geometry = new BoxGeometry(long, high, wide, bend > 0 ? 8 : 1, 1, 1).translate(long / 2, y, z);
    const at = geometry.getAttribute('position');
    if (bend > 0) for (let i = 0; i < at.count; i += 1) at.setY(i, at.getY(i) + sag(at.getX(i)));
    return geometry;
  };
  for (let i = 0; i < count; i += 1) {
    const z = (i - (fits - 1) / 2) * apart;
    const colour = colours[i % 2]!;
    solid.add(along(-0.13, 0.07, flange, z), colour);
    solid.add(along(-0.1 - (DEEP - 0.1) / 2, DEEP - 0.2, 0.06, z), colour);
    solid.add(along(-DEEP + 0.035, 0.07, flange, z), colour);
  }
  const planks = deck ? Math.round(long / 0.5) : 0;
  for (let k = 0; k < planks; k += 1) {
    const x = (long * (k + 0.5)) / planks;
    solid.add(bar((long / planks) * 0.92, 0.1, WIDE - 0.1).translate(x, -0.05 + sag(x), 0), { ...finish.timber, colour: BOARDS[(k * 5) % BOARDS.length]! });
  }
  return solid.build();
}

/** The one who shows the crane where to go, with cones around the place. They look along +z. */
export function signaller(): BufferGeometry {
  const solid = new Solid().join(person({ jacket: '#d9661f', bands: true, helmet: '#e8e6de', skin: '#a8714f', hair: '#231a14' }, SIGNAL));
  const [orange, white] = [finish.painted('#d9531e', 0.25), finish.painted('#e6e4dc', 0.2)];
  for (const [x, z] of [[-0.9, 0.5], [0.95, 0.35]] as const) {
    solid.add(box(0.4, 0.035, 0.4, 0.015).translate(x, 0.018, z), finish.rubber);
    for (const [low, high, colour] of [[0.035, 0.22, orange], [0.22, 0.34, white], [0.34, 0.45, orange], [0.45, 0.53, white], [0.53, 0.66, orange]] as const) solid.add(turned([[low, 0.15 - low * 0.19], [high, 0.15 - high * 0.19]], 16).translate(x, 0, z), colour);
  }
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
    for (let k = 0; k <= Math.max(1, Math.round(length / 1.4)); k += 1) solid.add(bar(0.04, 0.6, 0.42).translate(x - 0.06 - ((length - 0.12) * k) / Math.max(1, Math.round(length / 1.4)), y + 0.42, z), colour);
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
  const cab = { ...finish.painted('#2c5e57', 0.3), roughness: 0.34 };
  const black = finish.painted('#1a1e20', 0.3);
  const lamp = { ...finish.painted('#f6efda', 0), roughness: 0.12 };
  const amber = { ...finish.painted('#d9801c', 0), roughness: 0.2 };
  // Two long members with flanges, and cross members between them.
  for (const z of [-0.45, 0.45]) {
    solid.add(bar(7, 0.2, 0.03).translate(-0.05, 0.86, z), steel);
    for (const y of [0.755, 0.965]) solid.add(bar(7, 0.02, 0.13).translate(-0.05, y, z), steel);
  }
  for (const x of [-3.3, -2.1, -0.9, 0.3, 1.5]) solid.add(bar(0.09, 0.16, 0.86).translate(x, 0.86, 0), steel);

  // The cab: a shell with real openings, so that the driver is seen.
  const [back, nose, half] = [1.72, 3.44, 1.13];
  solid.add(box(nose - back, 0.14, half * 2, 0.04).translate((back + nose) / 2, 0.9, 0), cab);
  for (const side of [-1, 1]) solid.add(box(nose - back, 0.92, 0.07, 0.03).translate((back + nose) / 2, 1.38, side * (half - 0.035)), cab);
  solid.add(box(0.07, 1.96, half * 2, 0.03).translate(back + 0.035, 1.85, 0), cab).add(box(0.09, 0.98, half * 2, 0.04).translate(nose - 0.045, 1.35, 0), cab);
  solid.add(box(1.66, 0.13, half * 2 - 0.02, 0.06).translate(2.53, 2.83, 0), cab);
  for (const side of [-1, 1]) {
    const z = side * (half - 0.05);
    solid.add(beam([nose - 0.05, 1.8, z], [nose - 0.17, 2.8, z], 0.09, 0.08), cab).add(beam([back + 0.06, 1.8, z], [back + 0.06, 2.8, z], 0.12, 0.08), cab).add(beam([2.2, 1.8, z], [2.2, 2.8, z], 0.08, 0.07), cab);
    solid.add(bar(0.42, 0.95, 0.05).translate(1.98, 2.3, z), cab);
    // The seam of the door, its handle, hinges, a step and a mudguard.
    for (const x of [2.2, 3.28]) solid.add(bar(0.012, 0.84, 0.01).translate(x, 1.4, side * (half + 0.002)), black);
    solid.add(bar(1.08, 0.012, 0.01).translate(2.74, 0.98, side * (half + 0.002)), black).add(box(0.17, 0.04, 0.03, 0.01).translate(2.36, 1.66, side * (half + 0.02)), finish.steel);
    for (const y of [1.15, 1.6]) solid.add(rod([3.28, y - 0.05, side * (half + 0.012)], [3.28, y + 0.05, side * (half + 0.012)], 0.018, 8), steel);
    solid.add(box(0.46, 0.05, 0.22, 0.015).translate(3.02, 0.62, side * 1.02), steel).add(bar(0.04, 0.3, 0.16).translate(3.2, 0.76, side * 1.02), steel);
    for (const x of [2.9, 2.98, 3.06, 3.14]) solid.add(bar(0.02, 0.012, 0.18).translate(x, 0.65, side * 1.02), finish.steel);
    solid.add(skin((u, v, out) => {
      const angle = Math.PI * (0.02 + 0.96 * u);
      out.set(AXLES[0] + Math.cos(angle) * 0.66, WHEEL + Math.sin(angle) * 0.6, side * (0.84 + 0.33 * (side === 1 ? 1 - v : v)));
    }, 14, 1), black);
    // Mirrors on arms, with a second small one for the kerb.
    solid.add(pipe([[3.32, 2.62, side * half], [3.44, 2.64, side * (half + 0.24)], [3.44, 1.98, side * (half + 0.24)], [3.36, 1.96, side * half]], 0.014, 0.06, 6), steel);
    solid.add(box(0.07, 0.38, 0.2, 0.03).translate(3.43, 2.38, side * (half + 0.24)), black).add(bar(0.006, 0.32, 0.16).translate(3.392, 2.38, side * (half + 0.24)), finish.glass);
    solid.add(box(0.06, 0.14, 0.16, 0.025).translate(3.43, 2.08, side * (half + 0.24)), black);
    // Headlamps in bright rings, indicators and the wipers.
    const at = (g: BufferGeometry) => g.rotateZ(-Math.PI / 2).translate(nose + 0.06, 0.96, side * 0.82);
    solid.add(at(turned([[-0.06, 0.145], [0.03, 0.145], [0.045, 0.125], [0.03, 0.105]], 22)), finish.steel).add(at(turned([[0, 0.11], [0.03, 0.09], [0.05, 0.04], [0.053, 0]], 20)), lamp);
    solid.add(box(0.05, 0.09, 0.2, 0.02).translate(nose + 0.02, 1.2, side * 0.88), amber);
    solid.add(rod([nose + 0.015, 1.84, side * 0.12], [nose - 0.06, 2.42, side * 0.56], 0.011, 5), black).add(rod([nose, 1.95, side * 0.3], [nose - 0.075, 2.58, side * 0.62], 0.014, 5), black);
  }
  // Grille, badge, bumper with a tow hook, sun visor and lamps on the roof.
  solid.add(box(0.03, 0.44, 1.24, 0.01).translate(nose + 0.01, 1.42, 0), black);
  for (let k = 0; k < 6; k += 1) solid.add(bar(0.03, 0.026, 1.2).translate(nose + 0.035, 1.25 + k * 0.07, 0), finish.steel);
  solid.add(box(0.22, 0.34, 2.36, 0.05).translate(nose + 0.06, 0.66, 0), steel).add(bar(0.012, 0.11, 0.52).translate(nose + 0.178, 0.68, 0), finish.painted('#e8e6dc', 0.1));
  for (const z of [-0.5, 0.5]) solid.add(turned([[-0.018, 0.035], [-0.018, 0.07], [0.018, 0.07], [0.018, 0.035]], 12).rotateX(Math.PI / 2).translate(nose + 0.2, 0.6, z), yellow);
  solid.add(bar(0.28, 0.02, 2.06).rotateZ(-0.3).translate(nose - 0.02, 2.8, 0), black);
  for (const z of [-0.8, 0, 0.8]) solid.add(box(0.1, 0.05, 0.12, 0.02).translate(3.2, 2.92, z), amber);
  // Inside: two seats, the dashboard, the wheel and the one who drives.
  for (const z of [-0.5, 0.5]) solid.add(box(0.5, 0.14, 0.52, 0.05).translate(2.2, 1.3, z), black).add(box(0.13, 0.72, 0.5, 0.05).rotateZ(0.1).translate(1.94, 1.68, z), black);
  solid.add(box(0.3, 0.3, 2.06, 0.06).translate(3.25, 1.66, 0), black).add(rod([3.1, 1.62, -0.5], [2.86, 1.86, -0.5], 0.03, 8), black);
  solid.add(turned([[-0.014, 0.2], [0, 0.216], [0.014, 0.2], [0, 0.186], [-0.014, 0.2]], 20).rotateZ(0.75).translate(2.84, 1.88, -0.5), black);
  solid.join(person({ jacket: '#3c5a78', cap: '#8a2a1c', gloves: null, hair: '#4a3322', beard: true }, DRIVE).rotateY(Math.PI / 2).translate(2.3, 0.64, -0.5));

  // Exhaust with a shield of slots, air tank, fuel tank with straps, and hoses.
  solid.add(rod([1.55, 1, -0.95], [1.55, 3.05, -0.95], 0.06, 14), finish.steel).add(rod([1.55, 1.35, -0.95], [1.55, 2.35, -0.95], 0.095, 16), { ...finish.steel, roughness: 0.3 }).add(rod([1.55, 3.05, -0.95], [1.46, 3.19, -0.95], 0.062, 14), finish.steel);
  for (let k = 0; k < 9; k += 1) for (const turn of [0.5, 1.57, 2.64]) solid.add(bar(0.012, 0.06, 0.05).translate(0.093, 0, 0).rotateY(-turn).translate(1.55, 1.45 + k * 0.1, -0.95), black);
  for (const side of [-1, 1]) {
    solid.add(rod([0.35, 0.72, side * 0.85], [1.35, 0.72, side * 0.85], 0.24, 22), side === 1 ? { ...finish.steel, wear: 0.5 } : black);
    for (const x of [0.5, 1.2]) solid.add(turned([[-0.025, 0.243], [-0.025, 0.252], [0.025, 0.252], [0.025, 0.243]], 20).rotateZ(Math.PI / 2).translate(x, 0.72, side * 0.85), steel);
  }
  solid.add(rod([0.62, 0.94, 0.85], [0.62, 1, 0.85], 0.05, 12), black);
  for (const z of [-0.12, 0, 0.12]) solid.add(cable([[1.74, 1.5, z], [1.6, 1.3, z * 1.4], [1.45, 1.22, z * 1.2], [1.35, 1, z]], 0.014, 10, 5), z ? finish.painted('#a5301e', 0.1) : black);

  // The bed of planks in a steel edge, with what it carries strapped down.
  for (let k = 0; k < 9; k += 1) solid.add(bar(5.14, 0.08, 0.255).translate(-0.95, 1.13, (k - 4) * 0.262), { ...finish.timber, colour: ['#8a6d4c', '#7f6446', '#94754f'][k % 3]! });
  for (const side of [-1, 1]) {
    solid.add(box(5.24, 0.15, 0.05, 0.012).translate(-0.95, 1.09, side * 1.205), steel);
    for (const x of [-3.2, -2.3, -1.4, -0.5, 0.4, 1.3]) solid.add(bar(0.09, 0.05, 0.03).translate(x, 1.04, side * 1.245), finish.steel);
    for (const x of [-3.3, -0.95, 1.4]) solid.add(box(0.1, 0.05, 0.02, 0.008).translate(x, 1.12, side * 1.235), amber);
    // Mud flaps and a bar at the side, so that nobody gets under.
    solid.add(bar(0.03, 0.42, 0.34).translate(-3.25, 0.52, side * 0.98), finish.rubber);
    for (const y of [0.55, 0.78]) solid.add(rod([-0.95, y, side * 1.1], [0.2, y, side * 1.1], 0.022, 8), finish.steel);
    for (const x of [-0.8, 0.05]) solid.add(rod([x, 0.5, side * 1.1], [x, 1.02, side * 1.1], 0.02, 6), finish.steel);
  }
  for (const x of [1.66, -3.56]) solid.add(box(0.05, 0.15, 2.44, 0.012).translate(x, 1.09, 0), steel);
  solid.add(box(0.07, 1.05, 2.3, 0.02).translate(1.6, 1.68, 0), { ...finish.painted('#4d5659', 0.6) });
  for (const x of [-2.6, -1.4]) for (const z of [-0.95, 0.95]) solid.add(beam([x, 1.02, z], [x, 0.72, z], 0.08), steel);
  for (const z of [-0.62, 0.62]) for (let k = 0; k < 4; k += 1) solid.add(bar(1.7 - k * 0.38, 0.03, 0.1).translate(-2.075, 0.72 - k * 0.035, z), steel);
  for (const [x, z] of [[-2.2, 0.55], [-2.2, -0.55], [-0.95, 0.55], [-0.95, -0.55], [0.3, 0.55], [0.3, -0.55]] as const) solid.join(drum(z > 0 ? '#8d6a24' : '#4d5f58').translate(x, 1.17, z));
  for (const x of [-2.2, -0.95, 0.3]) {
    const over: Point[] = [[x, 1.1, 1.24], [x, 1.9, 1.11], [x, 2.245, 0.98], [x, 2.25, 0], [x, 2.245, -0.98], [x, 1.9, -1.11], [x, 1.1, -1.24]];
    for (let k = 1; k < over.length; k += 1) solid.add(beam(over[k - 1]!, over[k]!, 0.06, 0.012).clone(), finish.painted('#d07a1e', 0.2));
    solid.add(box(0.09, 0.2, 0.05, 0.015).translate(x, 1.5, 1.2), finish.steel);
  }
  // The back: a bar below, lamps in a row and a plate.
  solid.add(bar(0.06, 0.12, 2.2).translate(-3.56, 0.6, 0), finish.painted('#a5301e', 0.2));
  for (let k = 0; k < 5; k += 1) solid.add(bar(0.065, 0.122, 0.2).translate(-3.562, 0.6, (k - 2) * 0.44), finish.painted('#e8e6dc', 0.2));
  for (const side of [-1, 1]) for (const [dz, colour] of [[0.92, '#a31c12'], [0.74, '#d9801c'], [0.56, '#e8e6dc']] as const) solid.add(rod([-3.56, 0.9, side * dz], [-3.61, 0.9, side * dz], 0.07, 14), { ...finish.painted(colour, 0), roughness: 0.2 });
  return solid.build();
}

/** An oil drum 1.06 m tall, with two rolled hoops, a rim and the bungs in its lid. */
function drum(colour: string): BufferGeometry {
  const body = finish.painted(colour, 0.65);
  const r = 0.5;
  return new Solid()
    .add(turned([[0, 0], [0, r], [0.03, r + 0.014], [0.06, r], [0.34, r], [0.36, r + 0.018], [0.38, r], [0.68, r], [0.7, r + 0.018], [0.72, r], [1, r], [1.03, r + 0.014], [1.06, r], [1.06, r - 0.025], [1.03, r - 0.035], [1.03, 0]], 26), body)
    .add(turned([[1.03, 0.05], [1.06, 0.05], [1.06, 0]], 10).translate(0.3, 0, 0.1), finish.steel).add(turned([[1.03, 0.03], [1.05, 0.03], [1.05, 0]], 8).translate(-0.34, 0, -0.06), finish.steel)
    .build();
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
