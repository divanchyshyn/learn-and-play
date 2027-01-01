import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { simplify } from '../simplify';
import { finish, Solid } from '../solid';
import { bar, box, cable, outline, panel, propeller, rod, skin, turned, walls } from '../shapes';
import type { Point } from '../shapes';

/**
 * A small coastal fishing boat, built plank by plank. The bow points at +x, the
 * surface is at y = 0 and the middle at z = 0. Everything that stands on it or in
 * it is measured from the hull, so nothing can stick out through the side.
 */
const LONG = 6.4;
/** The paint line: red below it, blue above. */
const BOOT = 0.1;
const DECK = 0.3;

const past = (from: number, to: number, u: number): number => Math.max(0, (u - from) / (to - from));
/** Along the boat, 0 is the stern and 1 is the stem. */
export const rim = (u: number): number => 0.72 + 0.08 * past(0.3, 0, u) ** 2 + 0.7 * past(0.3, 1, u) ** 2;
const keel = (u: number): number => -0.62 + 0.12 * past(0.25, 0, u) ** 2 + 0.5 * past(0.74, 1, u) ** 2;
const widest = (u: number): number => 1.08 * (u < 0.42 ? 0.84 + 0.16 * Math.sin((u / 0.42) * (Math.PI / 2)) : Math.max(0, 1 - past(0.42, 1, u) ** 2.3) ** 0.72);
/** Full and round in the middle, sharp at the bow. */
const round = (u: number): number => 0.36 + 0.5 * past(0.45, 1, u) ** 1.4;

/** Where the outside of the hull is at a height, on the +z side. */
export function hullAt(u: number, y: number): Point {
  const high = Math.min(1, past(keel(u), rim(u), y));
  return [-LONG / 2 + u * LONG + 0.55 * u ** 5 * high, y, widest(u) * high ** round(u)];
}
/** How far along the boat something stands, near enough for things on deck. */
const along = (x: number): number => (x + LONG / 2) / LONG;
/** Room on each side of the middle, inside the planks. */
const room = (x: number, y: number): number => hullAt(along(x), y)[2] - 0.06;

const RED = finish.painted('#8f2b1c', 0.45);
const WHITE = finish.painted('#e6e3d8', 0.25);
const BLUE = finish.painted('#1b4a68', 0.3);
const GREY = finish.painted('#b9bdb6', 0.35);
const VARNISH = { ...finish.timber, colour: '#7a4a26', roughness: 0.4, wear: 0.3 };
const ORANGE = finish.painted('#d9551c', 0.12);
const dark = finish.darkSteel;

/** Planks from the keel up: how high each edge is, and the paint. */
const PLANKS: readonly { from: (u: number) => number; to: (u: number) => number; paint: typeof RED }[] = [
  ...[0, 1, 2, 3].map((i) => ({
    from: (u: number) => keel(u) + (BOOT - keel(u)) * (i / 4) ** 1.8,
    to: (u: number) => keel(u) + (BOOT - keel(u)) * ((i + 1) / 4) ** 1.8,
    paint: RED,
  })),
  { from: () => BOOT, to: () => BOOT + 0.055, paint: WHITE },
  ...[0, 1, 2, 3].map((i) => ({
    from: (u: number) => BOOT + 0.055 + (rim(u) - BOOT - 0.055) * (i / 4),
    to: (u: number) => BOOT + 0.055 + (rim(u) - BOOT - 0.055) * ((i + 1) / 4),
    paint: i === 3 ? WHITE : BLUE,
  })),
];

function hull(solid: Solid): void {
  for (const side of [1, -1]) {
    // Every plank laps over the one below, which gives each a thin shadow.
    for (const { from, to, paint } of PLANKS) {
      solid.add(skin((u, v, out) => {
        const w = side > 0 ? v : 1 - v;
        const [x, y, z] = hullAt(u, from(u) + (to(u) - from(u)) * w);
        out.set(x, y, side * (z + 0.022 * (1 - w) * Math.min(1, (1 - u) * 10)));
      }, 48, 3), paint);
    }
    // The inside of the rail, down to the deck.
    solid.add(skin((u, v, out) => {
      const w = side > 0 ? 1 - v : v;
      const [x, y, z] = hullAt(u * 0.985, DECK - 0.03 + (rim(u * 0.985) - DECK + 0.03) * w);
      out.set(x, y, side * Math.max(0, z - 0.05));
    }, 48, 2), GREY);
    const edge = (down: number, away: number): Point[] => Array.from({ length: 19 }, (_, i) => {
      const u = i / 18;
      const [x, y, z] = hullAt(u, rim(u) - down);
      return [x, y, side * (z + away)];
    });
    solid.add(cable(edge(-0.015, -0.02), 0.055, 54, 8), VARNISH).add(cable(edge(0.2, 0.012), 0.032, 54, 6), VARNISH);
  }
  // The stem, and the flat stern.
  solid.add(cable(Array.from({ length: 9 }, (_, i): Point => {
    const y = keel(1) + (rim(1) + 0.1 - keel(1)) * (i / 8);
    const [x] = hullAt(1, y);
    return [x + 0.01, y, 0];
  }), 0.05, 24, 8), VARNISH);
  const stern = (low: number, high: number, away: number, inside: boolean) => skin((u, v, out) => {
    const y = low + (high - low) * v;
    const [x, , z] = hullAt(0, y);
    out.set(x + away, y, (inside ? 1 - 2 * u : 2 * u - 1) * z);
  }, 12, 6);
  solid.add(stern(keel(0) + 0.001, BOOT, 0, false), RED).add(stern(BOOT, rim(0), 0, false), BLUE).add(stern(DECK, rim(0), 0.05, true), GREY);
  solid.add(rod([-LONG / 2 + 0.02, rim(0) + 0.015, -hullAt(0, rim(0))[2]], [-LONG / 2 + 0.02, rim(0) + 0.015, hullAt(0, rim(0))[2]], 0.055), VARNISH);
  // The deck follows the planks all the way round.
  solid.add(skin((u, v, out) => {
    const at = 0.004 + u * 0.93;
    const y = DECK + 0.2 * past(0.72, 1, at) ** 2;
    const [x, , z] = hullAt(at, y);
    out.set(x, y + 0.03 * (1 - (2 * v - 1) ** 2), (1 - 2 * v) * (z - 0.03));
  }, 40, 6), finish.timber);
  // Rudder and propeller, for those who look from below.
  const low = keel(0);
  solid.add(panel([[-3.62, -0.72, 0.02], [-3.34, -0.72, 0.02], [-3.24, 0.32, 0.02], [-3.5, 0.32, 0.02]], 0.04).translate(0, 0, -0.04), RED);
  solid.add(rod([-3.26, low + 0.06, 0], [-2.7, low + 0.1, 0], 0.03), finish.bronze).add(propeller(3, 0.2, 0.045, 0.28).translate(-3.2, low + 0.06, 0), finish.bronze);
}

/** The side windows: along the boat, and how wide. */
const WINDOWS = [[0.42, 0.36], [0.86, 0.36], [1.24, 0.26]] as const;
const SILL = 1.32;
/** The walls of the wheelhouse lean in a little: how far out they are at a height. */
const wall = (y: number): number => 0.6 - 0.06 * past(DECK, 2, y);

function panes(solid: Solid): void {
  for (const side of [1, -1]) {
    for (const [x, wide] of WINDOWS) solid.add(box(wide, 0.4, 0.03, 0.01).rotateX(-side * 0.035).translate(x, SILL + 0.22, side * (wall(SILL + 0.22) + 0.012)), finish.glass);
    solid.add(box(0.03, 0.4, 0.4, 0.01).rotateZ(0.09).translate(1.695, SILL + 0.22, side * 0.215), finish.glass);
  }
}

/** All the panes in one piece, for when somebody has turned the light on inside. */
export function boatWindows(): BufferGeometry {
  const solid = new Solid();
  panes(solid);
  return solid.build();
}

/** What lies close against the walls of the wheelhouse. */
function trim(solid: Solid): void {
  // A blue band below the windows, and dark frames around them.
  solid.add(walls([
    { y: 1.14, line: outline(0.13, 1.735, 0.585, 0.33, 0.08) },
    { y: 1.22, line: outline(0.13, 1.73, 0.583, 0.33, 0.08) },
  ], false), BLUE);
  for (const side of [1, -1]) {
    for (const [x, wide] of WINDOWS) solid.add(box(wide + 0.07, 0.47, 0.03, 0.015).rotateX(-side * 0.035).translate(x, SILL + 0.22, side * (wall(SILL + 0.22) + 0.004)), finish.rubber);
    solid.add(box(0.03, 0.47, 0.44, 0.015).rotateZ(0.09).translate(1.688, SILL + 0.22, side * 0.215), finish.rubber);
  }
  // A door at the back.
  solid.add(box(0.03, 1.4, 0.56, 0.02).translate(0.125, 1.04, 0.1), VARNISH).add(box(0.035, 0.34, 0.34, 0.02).translate(0.12, 1.45, 0.1), finish.glass);
}

function wheelhouse(solid: Solid): void {
  solid.add(walls([
    { y: DECK - 0.02, line: outline(0.12, 1.78, 0.6, 0.34, 0.08) },
    { y: 2, line: outline(0.17, 1.65, 0.54, 0.32, 0.08) },
  ]), WHITE);
  // The roof reaches out over the windows.
  solid.add(walls([
    { y: 1.99, line: outline(0.02, 1.86, 0.68, 0.36, 0.12) },
    { y: 2.06, line: outline(0.02, 1.86, 0.68, 0.36, 0.12) },
    { y: 2.09, line: outline(0.06, 1.8, 0.64, 0.34, 0.12) },
  ]), BLUE);
  // A handrail, and the exhaust.
  for (const side of [1, -1]) solid.add(rod([0.3, 2.2, side * 0.5], [1.4, 2.2, side * 0.5], 0.015, 6), finish.steel).add(rod([0.3, 2.06, side * 0.5], [0.3, 2.2, side * 0.5], 0.012, 5), finish.steel).add(rod([1.4, 2.06, side * 0.5], [1.4, 2.2, side * 0.5], 0.012, 5), finish.steel);
  solid.add(rod([0.02, 0.4, -0.45], [0.02, 2.5, -0.45], 0.045, 10), dark);
  // A lifebuoy with its white bands.
  const ring = (from: number, to: number, thick: number): BufferGeometry => cable(Array.from({ length: 12 }, (_, i): Point => {
    const turn = from + ((to - from) * i) / 11;
    return [0.62 + Math.cos(turn) * 0.17, 0.88 + Math.sin(turn) * 0.17, wall(0.88) + 0.045];
  }), thick, 24, 8);
  solid.add(ring(0, Math.PI * 1.999, 0.045), ORANGE);
  for (let i = 0; i < 4; i += 1) solid.add(ring(0.6 + i * (Math.PI / 2), 0.95 + i * (Math.PI / 2), 0.048), WHITE);
}

function rigging(solid: Solid): void {
  solid.add(rod([0.5, 2.05, 0], [0.5, 3.75, 0], 0.035, 10), WHITE).add(rod([0.5, 3.3, -0.42], [0.5, 3.3, 0.42], 0.02, 6), WHITE);
  // Radar on its bracket, lamps, and two aerials.
  solid.add(box(0.26, 0.05, 0.2, 0.02).translate(0.62, 2.86, 0), WHITE).add(turned([[0, 0], [0, 0.1], [0.12, 0.09], [0.12, 0]], 14).translate(0.68, 2.88, 0), WHITE).add(box(0.09, 0.07, 0.74, 0.03).translate(0.68, 3.04, 0), WHITE);
  for (const y of [3.42, 3.62]) solid.add(turned([[0, 0.045], [0.1, 0.045], [0.12, 0.02]], 10).translate(0.58, y, 0), dark);
  for (const [x, z] of [[0.25, -0.35], [0.3, 0.38]] as const) solid.add(rod([x, 2.08, z], [x - 0.12, 3.9, z], 0.008, 4), WHITE);
  // Stays to the bow and the rail.
  const [bow, high] = hullAt(1, rim(1));
  solid.add(rod([0.5, 3.6, 0], [bow - 0.08, high, 0], 0.009, 4), dark);
  for (const side of [1, -1]) solid.add(rod([0.5, 3.55, 0], [-0.05, rim(along(-0.05)), side * room(-0.05, 0.7)], 0.008, 4), dark);
  // The rail around the foredeck.
  for (const side of [1, -1]) {
    const post = (u: number, up: number): Point => {
      const [x, y, z] = hullAt(u, rim(u));
      return [x, y + up, side * Math.max(0, z - 0.05)];
    };
    for (const u of [0.82, 0.89, 0.95]) solid.add(rod(post(u, 0), post(u, 0.34), 0.014, 5), finish.steel);
    solid.add(cable([post(0.79, 0.02), post(0.82, 0.34), post(0.89, 0.34), post(0.95, 0.34), post(0.995, 0.36)], 0.016, 24, 6), finish.steel);
  }
  solid.add(bar(0.12, 0.2, 0.12).translate(2.4, DECK + 0.3, 0), VARNISH).add(rod([2.4, DECK + 0.38, -0.16], [2.4, DECK + 0.38, 0.16], 0.025), finish.steel);
}

/** Boxes for the catch, and a drum with a net. */
function gear(solid: Solid): void {
  const tub = finish.painted('#2f6f86', 0.3);
  for (const [x, y, z, turn] of [[-2.62, 0.5, -0.34, 0.03], [-2.62, 0.5, 0.36, -0.02], [-2.6, 0.84, -0.3, -0.05], [-1.9, 0.5, -0.4, 0.04], [-1.9, 0.5, 0.36, 0]] as const) {
    solid.add(box(0.62, 0.32, 0.56, 0.04).rotateY(turn).translate(x, y, z), tub).add(box(0.66, 0.05, 0.6, 0.02).rotateY(turn).translate(x, y + 0.15, z), finish.painted('#3d8299', 0.2));
  }
  const drum = -0.55;
  solid.add(turned([[-0.5, 0], [-0.5, 0.4], [-0.46, 0.4], [-0.46, 0.1]], 24).rotateX(Math.PI / 2).translate(drum, 0.82, 0), dark).add(turned([[0.46, 0.1], [0.46, 0.4], [0.5, 0.4], [0.5, 0]], 24).rotateX(Math.PI / 2).translate(drum, 0.82, 0), dark);
  for (let i = 0; i < 9; i += 1) solid.add(turned([[-0.055, 0.29], [0, 0.335 - (i % 3) * 0.012], [0.055, 0.29]], 18).rotateX(Math.PI / 2).translate(drum, 0.82, -0.4 + i * 0.1), finish.painted(i % 2 ? '#2f5a45' : '#3a6b52', 0.7));
  for (const side of [1, -1]) solid.add(bar(0.1, 0.6, 0.08).translate(drum, 0.58, side * 0.56), dark);
}

/** Buoys over the side, and a pole for the flag. */
function overTheSide(solid: Solid): void {
  const buoys: readonly [number, number, typeof ORANGE][] = [[0.13, 0.19, ORANGE], [0.36, 0.17, finish.painted('#e0a21f', 0.12)], [0.6, 0.18, ORANGE]];
  for (const side of [1, -1]) {
    for (const [u, size, paint] of buoys) {
      const y = rim(u) - 0.34;
      const [x, , z] = hullAt(u, y);
      const out = side * (z + size * 0.92);
      solid.add(turned([[-1, 0], [-0.9, 0.44], [-0.5, 0.87], [0, 1], [0.5, 0.84], [0.95, 0.32], [1.22, 0.2], [1.24, 0]], 18).scale(size, size, size).translate(x, y, out), paint);
      solid.add(rod([x, y + size * 1.15, out], [x, rim(u) + 0.03, side * (hullAt(u, rim(u))[2] - 0.02)], 0.012, 5), finish.rope);
    }
  }
  solid.add(rod([-3.12, rim(0), 0], [-3.42, 1.85, 0], 0.018, 6), VARNISH);
}

/** Everything that stands on the deck. */
export function onDeck(): BufferGeometry {
  const solid = new Solid();
  wheelhouse(solid);
  trim(solid);
  gear(solid);
  return solid.build();
}

/** The whole boat in one piece. Without `lit` the windows are plain glass; with it they come from `boatWindows`. */
export function fishingBoat(lit = false): BufferGeometry {
  const solid = new Solid();
  hull(solid);
  rigging(solid);
  overTheSide(solid);
  if (!lit) panes(solid);
  return mergeGeometries([solid.build(), onDeck()]);
}

/**
 * The boat to be seen from far away, with corners within `grid` metres of each other made into one. That would press the
 * windows and the door into the walls, where they flicker, so they are put on afterwards and stand well out.
 */
export function distantBoat(grid: number): BufferGeometry {
  const [whole, close] = [new Solid(), new Solid()];
  hull(whole);
  rigging(whole);
  overTheSide(whole);
  wheelhouse(whole);
  gear(whole);
  for (const side of [1, -1]) {
    for (const [x, wide] of WINDOWS) close.add(bar(wide, 0.4, 0.16).translate(x, SILL + 0.22, side * wall(SILL + 0.22)), finish.glass);
    close.add(bar(0.16, 0.4, 0.4).rotateZ(0.09).translate(1.69, SILL + 0.22, side * 0.215), finish.glass);
  }
  close.add(bar(0.12, 1.4, 0.56).translate(0.125, 1.04, 0.1), VARNISH).add(bar(0.24, 0.34, 0.34).translate(0.125, 1.45, 0.1), finish.glass);
  return mergeGeometries([simplify(whole.build(), grid), close.build().toNonIndexed()]);
}
