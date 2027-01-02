import { CylinderGeometry, ExtrudeGeometry, Path, Shape, SphereGeometry, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import { finish, Solid } from '../../three';
import type { Finish } from '../../three';
import { bar, box, cable, rod, turned } from '../../three/shapes';
import { boundsOf } from './flat';
import type { P2 } from './flat';
import type { Box, Chalk, Coat, Line, Picture, Sheet } from './picture';

/** Everything here is measured as the picture is: y = 0 is the ground, and the outside of the hull is at z = 0. */

const dark = finish.darkSteel;
const blue = finish.painted('#1f4d66', 0.55);
const primer = finish.painted('#7a4636', 0.6);
const bottom = finish.painted('#6d2418', 0.75);
const white = finish.painted('#d6d4c8', 0.5);
const yellow = finish.painted('#d79a1c', 0.45);
const green = finish.painted('#33423f', 0.5);
const groove = finish.painted('#15191b', 0);
const chalk = finish.painted('#f6f1e2', 0);
const marker = finish.painted('#c42d14', 0);

const COATS: Readonly<Record<Coat, Finish>> = {
  steel: { colour: '#8699a3', roughness: 0.36, metalness: 0.82, wear: 0.16 },
  given: finish.painted('#b0603a', 0.35),
  paint: finish.painted('#b3371f', 0.2),
  cover: finish.painted('#26586f', 0.25),
};

const shapeOf = (points: readonly P2[]): Shape => new Shape(points.map(([x, y]) => new Vector2(x, y)));
/** A flat plate with its back at z = 0. Its edges are broken a little, so that they catch the light. */
const cut = (points: readonly P2[], depth: number, hole?: readonly P2[] | null, edge = 0): BufferGeometry => {
  const shape = shapeOf(points);
  if (hole) shape.holes.push(new Path(hole.map(([x, y]) => new Vector2(x, y))));
  return new ExtrudeGeometry(shape, edge > 0
    ? { depth: depth - 2 * edge, bevelEnabled: true, bevelSize: edge, bevelOffset: -edge, bevelThickness: edge, bevelSegments: 1 }
    : { depth, bevelEnabled: false }).translate(0, 0, edge);
};
const block = (left: number, low: number, right: number, high: number): P2[] => [[left, low], [right, low], [right, high], [left, high]];

/** A painted or drawn line that lies on something. */
function stroke(solid: Solid, from: P2, to: P2, z: number, wide: number, high: number, look: Finish): void {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  solid.add(bar(Math.hypot(dx, dy), wide, high).rotateZ(Math.atan2(dy, dx)).translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z), look);
}

export const THICK = 0.1;
/** A plate around its own middle, with its grooves and what is marked on it. */
export function plate({ shape, coat, lines, marks }: Pick<Sheet, 'shape' | 'coat' | 'lines' | 'marks'>): BufferGeometry {
  const solid = new Solid().add(cut(shape, THICK, null, 0.014).translate(0, 0, -THICK / 2), COATS[coat]);
  // Seen from both sides, because it can be flipped.
  for (const [from, to] of lines) for (const z of [-THICK / 2, THICK / 2]) stroke(solid, from, to, z, 0.032, 0.008, groove);
  for (const mark of marks) drawMark(solid, mark, marker);
  return solid.build();
}

function drawMark(solid: Solid, mark: Chalk, look: Finish): void {
  const { z } = mark;
  if (mark.kind === 'dot') solid.add(new CylinderGeometry(0.1, 0.1, 0.02, 20).rotateX(Math.PI / 2).translate(mark.at[0], mark.at[1], z), look);
  else if (mark.kind === 'square') {
    // Two short lines that meet inside the corner.
    const [a, b] = mark.to.map(([x, y]): P2 => {
      const long = Math.hypot(x - mark.at[0], y - mark.at[1]);
      return [((x - mark.at[0]) / long) * 0.24, ((y - mark.at[1]) / long) * 0.24];
    }) as [P2, P2];
    const inner: P2 = [mark.at[0] + a[0] + b[0], mark.at[1] + a[1] + b[1]];
    stroke(solid, [mark.at[0] + a[0], mark.at[1] + a[1]], inner, z, 0.06, 0.02, look);
    stroke(solid, [mark.at[0] + b[0], mark.at[1] + b[1]], inner, z, 0.06, 0.02, look);
  } else if (mark.kind === 'line') {
    stroke(solid, mark.from, mark.to, z, 0.07, 0.02, look);
    if (!mark.arrow) return;
    const angle = Math.atan2(mark.to[1] - mark.from[1], mark.to[0] - mark.from[0]);
    for (const side of [-1, 1]) {
      const back = angle + Math.PI + side * 0.6;
      stroke(solid, mark.to, [mark.to[0] + Math.cos(back) * 0.3, mark.to[1] + Math.sin(back) * 0.3], z, 0.07, 0.02, look);
    }
  }
}
/** What is drawn with chalk on the hull. Numbers are signs of their own. */
export function chalked(marks: readonly Chalk[]): BufferGeometry {
  const solid = new Solid();
  for (const mark of marks) drawMark(solid, mark, chalk);
  return solid.build();
}
export function painted(lines: readonly Line[]): BufferGeometry {
  const solid = new Solid();
  for (const { from, to, z, heavy } of lines) stroke(solid, from, to, z, heavy ? 0.09 : 0.028, heavy ? 0.03 : 0.01, heavy ? yellow : white);
  return solid.build();
}

/** The side of the ship, with the hole cut out of it, and primer around the hole. */
export function hull({ frame: [left, , right, top], hole, bare: clear }: Pick<Picture, 'frame' | 'hole' | 'bare'>): BufferGeometry {
  const solid = new Solid();
  const [from, to, foot, rail] = [left - 11, right + 11, 0.42, top + 0.55];
  solid.add(cut(block(from, foot, to, rail), 0.14, hole).translate(0, 0, -0.14), blue);
  solid.add(cut(block(from, foot, to, 1.02), 0.006), bottom).add(cut(block(from, 1.02, to, 1.1), 0.008), white);
  let bare: Box = clear ?? [0, 0, 0, 0];
  if (hole) {
    const [l, b, r, t] = boundsOf(hole);
    bare = [l - 0.42, b - 0.36, r + 0.42, t + 0.36];
    solid.add(cut(block(...bare), 0.005, hole), primer);
  }
  const free = (x: number, y: number): boolean => x < bare[0] - 0.05 || x > bare[2] + 0.05 || y < bare[1] - 0.2 || y > bare[3] + 0.2;
  // Seams between the plates of the hull, with rivets along them.
  for (let x = Math.ceil((from + 1.3) / 2.6) * 2.6 - 1.3; x < to; x += 2.6) {
    for (let y = 1.25; y < rail - 0.1; y += 0.3) {
      if (!free(x, y)) continue;
      solid.add(bar(0.05, 0.3, 0.02).translate(x, y, 0.008), blue);
      for (const side of [-0.13, 0.13]) if (free(x + side, y)) solid.add(new SphereGeometry(0.032, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(x + side, y, 0.004), blue);
    }
  }
  // The rubbing strake, and the rail on deck.
  solid.add(rod([from, rail - 0.22, 0], [to, rail - 0.22, 0], 0.11, 10), dark).add(bar(to - from, 0.1, 0.34).translate((from + to) / 2, rail + 0.02, -0.06), white);
  for (const y of [0.45, 0.85]) solid.add(rod([from, rail + y, -0.1], [to, rail + y, -0.1], 0.028, 6), white);
  for (let x = from + 0.5; x < to; x += 1.3) solid.add(rod([x, rail, -0.1], [x, rail + 0.85, -0.1], 0.03, 6), white);
  // What she stands on.
  for (let x = from + 1; x < to; x += 2.4) solid.add(box(0.7, 0.24, 1.2, 0.03).translate(x, 0.12, -0.5), finish.timber).add(box(0.62, 0.2, 1.1, 0.03).translate(x, 0.33, -0.5), finish.timber);
  solid.add(bar(to - from, 0.1, 3).translate((from + to) / 2, foot + 0.05, -1.6), bottom);
  return solid.build();
}

/** Frames and stringers behind the hole. They cross where the squares meet. */
export function ribs(lines: readonly Line[]): BufferGeometry {
  const solid = new Solid();
  for (const { from, to, z } of lines) {
    stroke(solid, from, to, z, 0.1, 0.02, dark);
    stroke(solid, from, to, z - 0.11, 0.025, 0.2, dark);
  }
  return solid.build();
}

/** A sheet of painted steel on legs, in front of the hull. Its front is at z = 0.34. */
export function board([left, low, right, high]: Box): BufferGeometry {
  const solid = new Solid().add(box(right - left, high - low, 0.08, 0.02).translate((left + right) / 2, (low + high) / 2, 0.3), green);
  for (const x of [left + 0.03, right - 0.03]) solid.add(bar(0.1, high, 0.16).translate(x, high / 2, 0.28), dark).add(bar(0.14, 0.06, 1.1).translate(x, 0.03, 0.5), dark);
  for (const y of [low + 0.02, high - 0.03]) solid.add(bar(right - left, 0.1, 0.16).translate((left + right) / 2, y, 0.28), dark);
  return solid.build();
}

/** Shelves of angle iron that the plates lean on. */
export function rack(shelves: Picture['shelves']): BufferGeometry {
  const solid = new Solid();
  const top = Math.max(...shelves.map(([, , y]) => y)) + 1.1;
  for (const [left, right, y] of shelves) {
    solid.add(bar(right - left, 0.05, 0.42).translate((left + right) / 2, y - 0.025, 0.62), dark);
    solid.add(bar(right - left, 0.11, 0.035).translate((left + right) / 2, y - 0.04, 0.84), yellow);
    solid.add(bar(right - left, 0.06, 0.05).translate((left + right) / 2, y + 0.62, 0.45), dark);
  }
  for (const x of [shelves[0]![0] + 0.04, shelves[0]![1] - 0.04]) {
    solid.add(bar(0.08, top, 0.08).translate(x, top / 2, 0.4), yellow).add(bar(0.1, 0.06, 1).translate(x, 0.03, 0.62), yellow);
  }
  return solid.build();
}

/** An open crate of boards with iron corners. */
export function crate([left, , right, high]: Box): BufferGeometry {
  const solid = new Solid();
  const [back, front, wide, x] = [0.86, 1.62, right - left, (left + right) / 2];
  const boards = 4;
  const each = (high - 0.1) / boards;
  for (let i = 0; i < boards; i += 1) {
    const y = 0.1 + (i + 0.5) * each;
    for (const z of [back, front]) solid.add(box(wide, each - 0.025, 0.05, 0.01).translate(x, y, z), finish.timber);
    for (const at of [left, right]) solid.add(box(0.05, each - 0.025, front - back, 0.01).translate(at, y, (front + back) / 2), finish.timber);
  }
  solid.add(bar(wide, 0.05, front - back).translate(x, 0.1, (front + back) / 2), finish.timber);
  for (const at of [left, right]) for (const z of [back, front]) solid.add(bar(0.14, high, 0.09).translate(at, high / 2 + 0.03, z), dark);
  for (const at of [left + wide / 3, right - wide / 3]) solid.add(box(0.14, high - 0.06, 0.05, 0.01).translate(at, high / 2 + 0.04, front + 0.045), finish.timber);
  return solid.build();
}

/** What a welder has beside them: two gas bottles on a trolley to the left, and the welding machine with its cable to the right. */
export function tools([left, , right]: Box): BufferGeometry {
  const solid = new Solid();
  const bottle = (x: number, colour: string) => {
    solid.add(turned([[0.06, 0], [0.06, 0.14], [0.1, 0.155], [1.25, 0.155], [1.42, 0.09], [1.48, 0.05], [1.5, 0.05]], 18).translate(x, 0, 0.95), finish.painted(colour, 0.5));
    solid.add(rod([x, 1.48, 0.95], [x, 1.62, 0.95], 0.03, 8), finish.bronze).add(rod([x - 0.07, 1.56, 0.95], [x + 0.07, 1.56, 0.95], 0.025, 8), finish.bronze);
  };
  const at = left - 0.75;
  bottle(at - 0.18, '#2b5d86');
  bottle(at + 0.18, '#8c2f22');
  solid.add(box(0.8, 0.05, 0.45, 0.02).translate(at, 0.05, 0.95), dark).add(bar(0.72, 0.05, 0.03).translate(at, 0.95, 1.12), dark);
  for (const x of [-0.38, 0.38]) solid.add(rod([at + x, 0.05, 0.72], [at + x, 1.35, 0.68], 0.022, 8), dark);
  const machine = right + 0.85;
  solid.add(box(0.72, 0.62, 0.95, 0.04).translate(machine, 0.48, 0.95), finish.painted('#a8561f', 0.5)).add(box(0.6, 0.2, 0.03, 0.01).translate(machine, 0.62, 1.43), dark);
  for (const x of [-0.26, 0.26]) solid.add(rod([machine + x - 0.04, 0.12, 1.25], [machine + x + 0.04, 0.12, 1.25], 0.12, 14), finish.rubber).add(rod([machine + x - 0.04, 0.12, 0.65], [machine + x + 0.04, 0.12, 0.65], 0.12, 14), finish.rubber);
  solid.add(cable([[machine - 0.2, 0.4, 1.45], [machine - 0.4, 0.04, 1.8], [machine - 1.2, 0.03, 2.1], [machine - 2, 0.03, 1.7], [machine - 2.6, 0.03, 2], [machine - 3.1, 0.03, 1.5]], 0.025, 40), finish.rubber);
  return solid.build();
}
