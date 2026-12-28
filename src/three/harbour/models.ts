import type { BufferGeometry } from 'three';
import { paint } from '../look';
import { bar, beam, box, cable, corrugated, lattice, pipe, rod, turned } from '../shapes';
import { finish, Solid } from '../solid';

const yellow = finish.painted(paint.safetyYellow, 0.45);
const grey = finish.painted('#7d868a', 0.5);
const white = finish.painted(paint.white, 0.45);

/** Measures of the harbour crane: the hinge of the jib, the top of the tower, and the length of the jib. */
export const CRANE = { hinge: [1.6, 9.4], top: [-0.5, 14.4], jib: 18.6 } as const;

export function cranePortal(): BufferGeometry {
  const solid = new Solid();
  for (const x of [-2.6, 2.6]) {
    for (const z of [-2.6, 2.6]) {
      solid.add(beam([x, 0.9, z], [x * 0.5, 6.4, z * 0.5], 0.5, 0.5), yellow);
      solid.add(box(1.5, 0.55, 0.5, 0.06).translate(x, 0.62, z), finish.darkSteel);
      for (const dx of [-0.45, 0.45]) solid.add(turned([[-0.1, 0], [-0.1, 0.28], [0.1, 0.28], [0.1, 0]], 16).rotateX(Math.PI / 2).translate(x + dx, 0.3, z), finish.steel);
    }
    solid.add(beam([x * 0.82, 2.6, -2.15], [x * 0.82, 2.6, 2.15], 0.28), yellow);
  }
  for (const z of [-2.15, 2.15]) solid.add(beam([-2.15, 2.6, z], [2.15, 2.6, z], 0.28), yellow);
  solid.add(box(3.4, 0.6, 3.4, 0.05).translate(0, 6.6, 0), yellow);
  solid.add(turned([[6.9, 1.35], [7.25, 1.35], [7.25, 1.15], [7.5, 1.15]], 28), finish.darkSteel);
  // Ladder.
  for (const z of [-0.25, 0.25]) solid.add(rod([-2.5, 0.2, z], [-1.5, 7.2, z], 0.035, 6), white);
  for (let i = 1; i < 22; i += 1) solid.add(rod([-2.5 + i / 22, 0.2 + (i / 22) * 7, -0.25], [-2.5 + i / 22, 0.2 + (i / 22) * 7, 0.25], 0.018, 5), white);
  return solid.build();
}

/** The machine house, cab and tower, which turn on the portal. */
export function craneHouse(): BufferGeometry {
  const solid = new Solid();
  solid.add(box(5.4, 0.35, 3, 0.05).translate(-0.7, 7.7, 0), finish.darkSteel);
  solid.add(box(3.2, 2.3, 2.8, 0.08).translate(-1.7, 9, 0), yellow);
  solid.add(box(3.4, 0.12, 3, 0.04).translate(-1.7, 10.2, 0), grey);
  for (let y = 8.4; y < 9.6; y += 0.16) solid.add(bar(1.6, 0.04, 0.06).translate(-1.9, y, 1.42), finish.darkSteel).add(bar(1.6, 0.04, 0.06).translate(-1.9, y, -1.42), finish.darkSteel);
  solid.add(box(1.1, 1.5, 2.9, 0.08).translate(-3.7, 8.7, 0), grey);
  // The cab, hung out where the driver sees the hook.
  solid.add(box(1.5, 0.75, 1.3, 0.06).translate(1.6, 8.25, 1.55), white);
  solid.add(box(1.44, 1, 1.24, 0.04).translate(1.6, 9.1, 1.55), finish.glass);
  solid.add(box(1.7, 0.1, 1.5, 0.03).translate(1.6, 9.65, 1.55), white);
  for (const [x, z] of [[0.87, 0.92], [2.33, 0.92], [0.87, 2.18], [2.33, 2.18]] as const) solid.add(bar(0.08, 1.05, 0.08).translate(x, 9.1, z), white);
  const [topX, topY] = CRANE.top;
  for (const z of [-0.8, 0.8]) {
    solid.add(beam([0.9, 7.8, z], [topX, topY, z * 0.4], 0.24), yellow);
    solid.add(beam([-3, 10.2, z], [topX, topY, z * 0.4], 0.18), yellow);
  }
  solid.add(turned([[-0.4, 0], [-0.4, 0.42], [-0.3, 0.36], [0.3, 0.36], [0.4, 0.42], [0.4, 0]], 18).rotateX(Math.PI / 2).translate(topX, topY + 0.1, 0), finish.darkSteel);
  return solid.build();
}

/** The jib, lying along +x from its hinge at the origin. */
export function craneJib(): BufferGeometry {
  return new Solid()
    .add(lattice([0, 0, 0], [CRANE.jib, 0, 0], 1.5, 1.3, 13, 0.13, 0.42), yellow)
    .add(turned([[-0.09, 0], [-0.09, 0.4], [0, 0.33], [0.09, 0.4], [0.09, 0]], 18).rotateX(Math.PI / 2).translate(CRANE.jib, 0, 0), finish.darkSteel)
    .build();
}

/** Two wires of 1 m, along x or y. They are stretched to where they end. */
export function wires(along: 'x' | 'y', apart: number, radius: number): BufferGeometry {
  const solid = new Solid();
  for (const side of [-apart / 2, apart / 2]) solid.add(along === 'x' ? rod([0, 0, side], [1, 0, side], radius, 5) : rod([side, 0, 0], [side, 1, 0], radius, 5), finish.darkSteel);
  return solid.build();
}

/** The block and the hook. The hook's eye is at the origin. */
export function hook(): BufferGeometry {
  return new Solid()
    .add(box(0.6, 0.75, 0.32, 0.08).translate(0, 0.85, 0), yellow)
    .add(cable([[0, 0.5, 0], [0, 0.3, 0], [0.16, 0.12, 0], [0.12, -0.08, 0], [-0.06, -0.12, 0], [-0.16, 0.02, 0]], 0.055, 24, 8), finish.steel)
    .build();
}

/** A steel shed with corrugated walls, 14 × 11 m. The door faces -x. */
export const SHED = { long: 16, wide: 11, eaves: 6.2, ridge: 8.4, door: 6 } as const;
export function shed(): BufferGeometry {
  const { long, wide, eaves, ridge, door } = SHED;
  const cladding = finish.painted('#8f9d9c', 0.6);
  const solid = new Solid();
  const front = (wide - door) / 2;
  const facing = (g: BufferGeometry) => g.rotateY(-Math.PI / 2);
  solid.add(facing(corrugated(front, eaves)).translate(0, 0, -wide / 2), cladding);
  solid.add(facing(corrugated(front, eaves)).translate(0, 0, door / 2), cladding);
  solid.add(facing(corrugated(door, eaves - 4.8)).translate(0, 4.8, -door / 2), cladding);
  solid.add(corrugated(long, eaves).translate(0, 0, wide / 2), cladding);
  solid.add(corrugated(long, eaves).rotateY(Math.PI).translate(long, 0, -wide / 2), cladding);
  // Gable, one sheet per step up to the ridge.
  const steps = 22;
  for (let i = 0; i < steps; i += 1) {
    const z0 = -wide / 2 + (wide / steps) * i;
    const middle = Math.abs(z0 + wide / steps / 2);
    solid.add(facing(corrugated(wide / steps, (ridge - eaves) * (1 - middle / (wide / 2)) + 0.05, 0.25)).translate(0, eaves, z0), cladding);
  }
  const slope = Math.hypot(wide / 2 + 0.35, ridge - eaves);
  const angle = Math.atan2(ridge - eaves, wide / 2);
  for (const side of [1, -1]) {
    const sheet = corrugated(long + 0.7, slope, 0.3).rotateX(-Math.PI / 2 + angle);
    if (side === -1) sheet.rotateY(Math.PI).translate(long + 0.7, 0, 0);
    solid.add(sheet.translate(-0.35, ridge - Math.sin(angle) * slope + 0.02, (Math.cos(angle) * slope) * side), finish.painted('#5d696c', 0.6));
  }
  solid.add(corrugated(wide, eaves).rotateY(Math.PI / 2).translate(long, 0, wide / 2), cladding);
  // Frame, door leaves pushed aside, gutters.
  for (const z of [-door / 2, door / 2]) solid.add(box(0.3, 4.9, 0.25, 0.03).translate(-0.05, 2.45, z), yellow);
  solid.add(box(0.3, 0.3, door + 0.25, 0.03).translate(-0.05, 4.85, 0), yellow);
  solid.add(facing(corrugated(2.2, 4.7, 0.36)).translate(-0.14, 0.05, door / 2 + 0.15), finish.painted('#2f5563', 0.55));
  for (const z of [-wide / 2 - 0.3, wide / 2 + 0.3]) solid.add(rod([-0.4, eaves - 0.12, z], [long + 0.4, eaves - 0.12, z], 0.09), grey);
  solid.add(pipe([[-0.1, eaves - 0.12, wide / 2 + 0.3], [-0.1, 0, wide / 2 + 0.3]], 0.06), grey);
  return solid.build();
}

/** What is seen through the open door. It glows when the lamps are on: give its `Surface` an emissive colour. */
export function shedInside(): BufferGeometry {
  const { long, wide, eaves } = SHED;
  const wall = finish.painted('#6d7674', 0.7);
  const solid = new Solid()
    .add(corrugated(wide, eaves).rotateY(-Math.PI / 2).translate(long - 0.1, 0, -wide / 2), wall)
    .add(corrugated(long, eaves).translate(0, 0, -wide / 2 + 0.1), wall)
    .add(corrugated(long, eaves).rotateY(Math.PI).translate(long, 0, wide / 2 - 0.1), wall)
    .add(bar(long - 0.4, 0.05, wide - 0.2).translate(long / 2 + 0.1, eaves, 0), finish.painted('#4c5354', 0.6));
  // Shelves and a workbench.
  for (const z of [-3.6, -1, 1.6]) {
    for (const y of [0.9, 1.8, 2.7]) solid.add(bar(0.9, 0.06, 2.3).translate(long - 0.8, y, z), finish.darkSteel);
    for (const dz of [-1.15, 1.15]) solid.add(bar(0.9, 3.1, 0.06).translate(long - 0.8, 1.55, z + dz), finish.painted('#2f5563', 0.5));
    for (let i = 0; i < 6; i += 1) solid.add(box(0.5, 0.35 + (i % 3) * 0.1, 0.5, 0.02).translate(long - 0.8, 1.12 + (i % 3) * 0.9, z - 0.8 + i * 0.32), i % 2 ? finish.timber : finish.painted('#8a2a1c', 0.6));
  }
  solid.add(box(3.4, 0.1, 1, 0.02).translate(5, 0.95, -wide / 2 + 0.8), finish.timber);
  for (const x of [3.5, 6.5]) solid.add(bar(0.1, 0.9, 0.9).translate(x, 0.45, -wide / 2 + 0.8), finish.darkSteel);
  return solid.build();
}

/** A 20 foot container: 6.06 m long along x, standing on y = 0. */
export const CONTAINER = [6.06, 2.59, 2.44] as const;
export function container(colour: string): BufferGeometry {
  const [long, high, deep] = CONTAINER;
  const sheet = finish.painted(colour, 0.6);
  const solid = new Solid();
  const inner = long - 0.3;
  for (const back of [false, true]) {
    const wall = corrugated(inner, high - 0.3, 0.28, 0.045).translate(-inner / 2, 0.16, deep / 2 - 0.06);
    solid.add(back ? wall.rotateY(Math.PI) : wall, sheet);
    const end = corrugated(deep - 0.25, high - 0.3, back ? 1.09 : 0.28, 0.04).translate(-(deep - 0.25) / 2, 0.16, long / 2 - 0.06);
    solid.add(end.rotateY(back ? -Math.PI / 2 : Math.PI / 2), sheet);
  }
  solid.add(bar(long - 0.1, 0.04, deep - 0.1).translate(0, high - 0.05, 0), sheet);
  solid.add(bar(long - 0.1, 0.06, deep - 0.1).translate(0, 0.13, 0), finish.darkSteel);
  for (const y of [0.09, high - 0.08]) {
    for (const z of [-1, 1]) solid.add(bar(long, 0.16, 0.12).translate(0, y, z * (deep / 2 - 0.06)), sheet);
    for (const x of [-1, 1]) solid.add(bar(0.12, 0.16, deep).translate(x * (long / 2 - 0.06), y, 0), sheet);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) solid.add(bar(0.17, high, 0.17).translate(x * (long / 2 - 0.085), high / 2, z * (deep / 2 - 0.085)), sheet);
  for (const z of [-0.75, -0.3, 0.3, 0.75]) solid.add(rod([-long / 2 - 0.02, 0.15, z], [-long / 2 - 0.02, high - 0.15, z], 0.022, 6), finish.steel);
  return solid.build();
}

/** A mooring bollard of cast iron. */
export function mooring(): BufferGeometry {
  return new Solid().add(turned([[0, 0.36], [0.06, 0.36], [0.08, 0.2], [0.34, 0.17], [0.42, 0.3], [0.52, 0.3], [0.58, 0.2], [0.6, 0]], 20), finish.painted('#23282a', 0.7)).build();
}

/** A mast with two floodlights. The lamps face +x and are 8.4 m up. */
export function lampMast(): BufferGeometry {
  const solid = new Solid()
    .add(turned([[0, 0.24], [0.5, 0.24], [0.5, 0.12], [8.3, 0.075], [8.3, 0]], 12), finish.steel)
    .add(box(0.7, 0.45, 0.7, 0.05).translate(0, 0.2, 0), finish.painted('#8d8d86', 0.6))
    .add(rod([0, 8.2, -0.7], [0, 8.2, 0.7], 0.05), finish.steel);
  for (const z of [-0.5, 0.5]) solid.add(box(0.18, 0.4, 0.6, 0.04).rotateZ(-0.5).translate(0.1, 8.42, z), finish.darkSteel);
  return solid.build();
}

/** A steel ladder down the quay wall, for whoever falls in. Its top is at the origin, the wall faces -x. */
export function quayLadder(depth: number): BufferGeometry {
  const solid = new Solid();
  for (const z of [-0.22, 0.22]) solid.add(pipe([[0.45, 0, z], [0.45, 0.6, z], [-0.12, 0.6, z], [-0.12, -depth, z]], 0.028, 0.2, 6), yellow);
  for (let y = -0.1; y > -depth; y -= 0.3) solid.add(rod([-0.12, y, -0.22], [-0.12, y, 0.22], 0.018, 5), yellow);
  return solid.build();
}

/** A truck tyre as a fender on a quay wall that faces -x. The top of the chain is at the origin. */
export function quayTyre(): BufferGeometry {
  return new Solid()
    .add(turned([[-0.15, 0.27], [-0.17, 0.44], [-0.11, 0.55], [0.11, 0.55], [0.17, 0.44], [0.15, 0.27], [-0.15, 0.27]], 20).rotateZ(Math.PI / 2).translate(-0.17, -0.95, 0), finish.rubber)
    .add(rod([-0.05, 0, 0.1], [-0.1, -0.6, 0.08], 0.022, 5), finish.darkSteel)
    .add(rod([-0.05, 0, -0.1], [-0.1, -0.6, -0.08], 0.022, 5), finish.darkSteel)
    .build();
}
