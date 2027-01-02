import type { BufferGeometry } from 'three';
import { container, finish, paint, placed, Solid } from '../../three';
import type { Finish } from '../../three';
import { bar, beam, box, corrugated, outline, rod, turned, walls } from '../../three/shapes';
import { CELL } from './view';

/** Everything here is measured with the ground at y = 0. */

const yellow = finish.painted(paint.safetyYellow, 0.45);
const white = finish.painted('#dcdcd2', 0.45);
const grey = finish.painted('#7d868a', 0.5);
const dark = finish.darkSteel;
/** Paint on the ground. */
const line = finish.painted('#e3dfcf', 0.75);

/** The outside of a container. The rest of `CELL` is air, so that each can be told from the one beside it. */
export const BOX = CELL - 0.07;

/** A container as long as it is wide and high, standing on y = 0. Its paint is the colour of its instance. */
export function cube(): BufferGeometry {
  const sheet = finish.painted('#f4f4f0', 0.62);
  const frame = finish.painted('#cfcfca', 0.7);
  const half = BOX / 2;
  const inner = BOX - 0.3;
  const solid = new Solid();
  for (let i = 0; i < 4; i += 1) solid.add(corrugated(inner, BOX - 0.3, 0.3, 0.05).translate(-inner / 2, 0.15, half - 0.075).rotateY((i * Math.PI) / 2), sheet);
  solid.add(bar(BOX - 0.1, 0.04, BOX - 0.1).translate(0, BOX - 0.05, 0), sheet);
  for (const a of [-1, 1]) {
    for (const y of [0.09, BOX - 0.08]) {
      solid.add(bar(BOX, 0.16, 0.13).translate(0, y, a * (half - 0.065)), frame);
      solid.add(bar(0.13, 0.16, BOX).translate(a * (half - 0.065), y, 0), frame);
    }
    for (const b of [-1, 1]) solid.add(bar(0.17, BOX, 0.17).translate(a * (half - 0.085), BOX / 2, b * (half - 0.085)), frame);
  }
  return solid.build();
}

/** Paint that containers have, and that the weather has bleached. */
export const PAINTS = ['#a63a28', '#3576a0', '#c08a2e', '#5b8a72', '#c9c8bb', '#8a5548', '#5f74ab'] as const;

/** Squares painted on the ground, `wide` along x and `deep` along z, around the middle. */
export function squares(wide: number, deep: number, paintOf: Finish = line): BufferGeometry {
  const solid = new Solid();
  const [x, z] = [(wide * CELL) / 2, (deep * CELL) / 2];
  for (let i = 0; i <= wide; i += 1) solid.add(bar(0.11, 0.012, deep * CELL + 0.11).translate(i * CELL - x, 0.006, 0), paintOf);
  for (let i = 0; i <= deep; i += 1) solid.add(bar(wide * CELL + 0.11, 0.012, 0.11).translate(0, 0.006, i * CELL - z), paintOf);
  return solid.build();
}

/** The turntable: a round steel deck in the ground, with the squares to build on. */
export const TABLE = 6;
export function table(): BufferGeometry {
  return new Solid()
    .add(turned([[-0.2, TABLE], [0.1, TABLE], [0.12, TABLE - 0.1], [0.12, 0]], 64), finish.painted('#53595a', 0.75))
    .add(turned([[0.1, TABLE + 0.5], [0.13, TABLE + 0.5], [0.13, TABLE + 0.16], [0.1, TABLE + 0.16]], 64), yellow)
    .join(squares(3, 3).translate(0, 0.12, 0))
    .build();
}
export const TABLE_TOP = 0.12;

/** The gantry crane: two legs on rails at each side, and girders across. */
export const GANTRY = { half: 9.4, high: 13.4, rails: 2.6 } as const;
export function gantry(): BufferGeometry {
  const { half, high, rails } = GANTRY;
  const solid = new Solid();
  for (const x of [-half, half]) {
    for (const z of [-rails, rails]) {
      solid.add(beam([x, 0.9, z], [x, high, z * 0.5], 0.5, 0.55), yellow);
      solid.add(box(0.6, 0.6, 1.5, 0.06).translate(x, 0.6, z), dark);
      for (const dz of [-0.45, 0.45]) solid.add(turned([[-0.1, 0], [-0.1, 0.28], [0.1, 0.28], [0.1, 0]], 14).rotateZ(Math.PI / 2).translate(x, 0.3, z + dz), finish.steel);
    }
    solid.add(beam([x, 1.5, -rails], [x, 1.5, rails], 0.35, 0.4), yellow);
    solid.add(beam([x, 7, -rails * 0.77], [x, 7, rails * 0.77], 0.28), yellow);
    solid.add(beam([x, high, -rails * 0.6], [x, high, rails * 0.6], 0.5), yellow);
  }
  for (const z of [-1.2, 1.2]) {
    solid.add(box(half * 2 + 2, 1, 0.42, 0.04).translate(0, high + 0.5, z), yellow);
    solid.add(bar(half * 2 + 2, 0.06, 0.5).translate(0, high + 1.03, z), dark);
    for (let x = -half; x <= half; x += 2.35) solid.add(rod([x, high + 1, z * 1.25], [x, high + 2, z * 1.25], 0.03, 5), white);
    solid.add(rod([-half, high + 2, z * 1.25], [half, high + 2, z * 1.25], 0.03, 5), white);
  }
  // A ladder up one leg, and the cab.
  const x = -half - 0.35;
  for (const z of [-0.25, 0.25]) solid.add(rod([x, 0.6, z + rails * 0.6], [x, high, z + rails * 0.6], 0.03, 5), white);
  for (let y = 0.9; y < high; y += 0.35) solid.add(rod([x, y, rails * 0.6 - 0.25], [x, y, rails * 0.6 + 0.25], 0.018, 4), white);
  solid.add(box(1.5, 0.8, 1.4, 0.06).translate(half - 1.3, high - 2, 0), white).add(box(1.42, 0.9, 1.32, 0.04).translate(half - 1.3, high - 1.15, 0), finish.glass).add(box(1.7, 0.1, 1.6, 0.03).translate(half - 1.3, high - 0.65, 0), white);
  return solid.build();
}

/** Runs along the girders, with the winch. */
export function trolley(): BufferGeometry {
  const solid = new Solid().add(box(2.2, 0.3, 3, 0.04).translate(0, GANTRY.high + 1.2, 0), dark).add(box(1.3, 0.8, 1.2, 0.06).translate(0, GANTRY.high + 1.7, 0), grey);
  return solid.add(turned([[-0.7, 0.3], [0.7, 0.3]], 14).rotateX(Math.PI / 2).translate(0, GANTRY.high + 0.9, 0), finish.steel).build();
}

/** The frame that locks on to the corners of a container. Its underside is at y = 0. */
export function spreader(): BufferGeometry {
  const solid = new Solid();
  const half = BOX / 2 - 0.08;
  for (const a of [-1, 1]) {
    solid.add(bar(BOX, 0.2, 0.2).translate(0, 0.2, a * half), yellow).add(bar(0.2, 0.2, BOX).translate(a * half, 0.2, 0), yellow);
    for (const b of [-1, 1]) solid.add(bar(0.26, 0.34, 0.26).translate(a * half, 0.12, b * half), dark);
  }
  return solid.add(box(1.1, 0.45, 1.1, 0.06).translate(0, 0.45, 0), yellow).add(bar(0.2, 0.16, BOX - 0.3).translate(0, 0.24, 0), yellow).add(bar(BOX - 0.3, 0.16, 0.2).translate(0, 0.24, 0), yellow).build();
}

/** Four wires of 1 m, stretched from the spreader to the trolley. */
export function falls(): BufferGeometry {
  const solid = new Solid();
  for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) solid.add(rod([x, 0, z], [x, 1, z], 0.022, 5), dark);
  return solid.build();
}

/** A small container ship along x, with an open deck. Its deck is at y = 0. */
export const SHIP = { beam: 8.6, deck: 1.1 } as const;
export function ship(): BufferGeometry {
  const half = SHIP.beam / 2 + 0.5;
  const hull = (out: number) => outline(-24 + out, 27 - out, half - out * 0.3, 11, 1.6);
  const solid = new Solid();
  solid.add(walls([{ y: -5, line: hull(1) }, { y: -2.9, line: hull(0.2) }]), finish.painted(paint.hullRed, 0.7));
  solid.add(walls([{ y: -2.9, line: hull(0.2) }, { y: 0, line: hull(0) }]), finish.painted('#1d3a4c', 0.55));
  solid.add(walls([{ y: 0, line: hull(0.05) }, { y: 0.02, line: hull(0.05) }]), finish.painted('#6b3a2c', 0.7));
  solid.add(walls([{ y: 0, line: hull(-0.05) }, { y: 0.5, line: hull(-0.05) }], false), white);
  // The bridge at the stern.
  solid.add(box(6, 5.5, 7.6, 0.08).translate(-19, 2.75, 0), white).add(box(4.6, 2.4, 8.4, 0.08).translate(-18.6, 6.7, 0), white);
  solid.add(box(4.7, 0.9, 7.8, 0.03).translate(-18.5, 7.1, 0), finish.glass).add(box(5, 0.14, 9, 0.04).translate(-18.6, 8, 0), white);
  for (const y of [1.6, 3.4]) for (const z of [-2.7, -0.9, 0.9, 2.7]) solid.add(box(0.06, 0.7, 0.9, 0.02).translate(-15.98, y, z), finish.glass);
  solid.add(box(1.8, 3, 2, 0.1).translate(-20.5, 9.3, 0), finish.painted(paint.hullBlue, 0.5)).add(rod([-18, 8, 0], [-18, 11.5, 0], 0.08), white);
  solid.add(rod([20, 0, 0], [20, 5, 0], 0.1), white);
  return solid.build();
}
/** Places on its deck: 3 across, from the bow towards the bridge. */
export const DECK = { across: 3, along: 8, bow: 7 } as const;

/**
 * Room for containers between two bulkheads of a ship, cut open towards the player. The corner at the back is where x and z
 * are smallest, and the middle of the floor is the origin.
 */
export function hold(long: number, wide: number, high: number): BufferGeometry {
  const [x, z, top] = [(long * CELL) / 2, (wide * CELL) / 2, high * CELL];
  const plate = finish.painted('#71807c', 0.65);
  const rib = finish.painted('#5f6d69', 0.7);
  const mark = finish.painted('#dfc06a', 0.5);
  const solid = new Solid();
  const thick = 0.25;
  // The floor and the double bottom below it, where the ship is cut.
  solid.add(bar(x * 2 + thick + 0.5, 0.2, z * 2 + thick + 0.5).translate(0.125 - thick / 2, -0.1, 0.125 - thick / 2), finish.painted('#8d5846', 0.6));
  solid.add(bar(x * 2 + thick + 0.4, 1.5, z * 2 + thick + 0.4).translate(0.1, -0.95, 0.1), finish.painted(paint.hullRed, 0.6));
  solid.add(bar(x * 2 + thick + 0.5, 0.12, z * 2 + thick + 0.5).translate(0.125 - thick / 2, -1.75, 0.125 - thick / 2), dark);
  // The bulkheads, with a line for every layer and a guide for every place.
  solid.add(bar(x * 2 + thick, top, thick).translate(-thick / 2, top / 2, -z - thick / 2), plate).add(bar(thick, top, z * 2).translate(-x - thick / 2, top / 2, 0), plate);
  solid.add(bar(x * 2 + thick + 0.2, 0.2, thick + 0.2).translate(-thick / 2, top + 0.1, -z - thick / 2), rib).add(bar(thick + 0.2, 0.2, z * 2 + 0.2).translate(-x - thick / 2, top + 0.1, 0), rib);
  for (let y = 1; y <= high; y += 1) {
    solid.add(bar(x * 2, 0.12, 0.03).translate(0, y * CELL - 0.02, -z + 0.015), mark).add(bar(0.03, 0.12, z * 2).translate(-x + 0.015, y * CELL - 0.02, 0), mark);
  }
  for (let i = 1; i < long; i += 1) solid.add(bar(0.1, top, 0.03).translate(i * CELL - x, top / 2, -z + 0.015), mark);
  for (let i = 1; i < wide; i += 1) solid.add(bar(0.03, top, 0.1).translate(-x + 0.015, top / 2, i * CELL - z), mark);
  return solid.join(squares(long, wide, mark)).build();
}

/** What stands on the quay behind the hold, which ends 18 m away. */
export function stock(): BufferGeometry {
  const solid = new Solid();
  const colours = ['#7c3426', '#28566b', '#8b8f88', '#8a6a24', '#3d5f52'];
  for (let i = 0; i < 6; i += 1) for (let y = 0; y < 2 - (i % 2); y += 1) solid.join(placed(container(colours[(i * 2 + y) % 5]!), [-19 + i * 7.3, y * 2.59, -23.5], i % 3 ? 0 : 2));
  return solid.join(placed(new Solid().add(bar(120, 0.3, 0.3), finish.timber).build(), [0, 0.13, -18.2])).build();
}

/** The rails of the crane. */
export function rails(): BufferGeometry {
  const solid = new Solid();
  for (const x of [-GANTRY.half, GANTRY.half]) solid.add(bar(0.5, 0.05, 30).translate(x, 0.025, 7), dark).add(bar(0.09, 0.12, 30).translate(x, 0.07, 7), finish.steel);
  return solid.build();
}
