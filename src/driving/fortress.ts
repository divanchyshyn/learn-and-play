import type { BufferGeometry } from 'three';
import { createRng } from '../maths';
import { finish, Solid } from '../three';
import type { Finish } from '../three';
import { bar, beam, rod, skin, turned } from '../three/shapes';
import { anemone, cannon, coral, swaying, together } from './growth';
import { FORT, onSide, SIDES, wallHigh } from './ruins';
import { kelp } from './sunken';

/** The old fortress on the bed of the fjord, stone by stone. y = 0 is the bed, and the gate is towards −z. */

const stone = (colour: string, wear = 0.3): Finish => ({ colour, roughness: 0.95, metalness: 0, wear });
/** Most are plain, and some have weed on them. */
const STONES = ['#8f8872', '#827c69', '#9a927a', '#77725f', '#8a8068', '#6b7156'].map((colour) => stone(colour));
const CORE = stone('#47443a', 0.9);
const HOLE = finish.painted('#0a1113', 0);
/** How high a course is, and how long its stones are. */
const [COURSE, LONG] = [0.8, 1.7];

export function fortress(): BufferGeometry {
  const { next } = createRng('fortress');
  const solid = new Solid();
  const pick = (): Finish => STONES[Math.floor(next() * STONES.length)]!;
  /** One stone, a little out of line, turned `turn` around the upright axis. */
  const lay = (long: number, high: number, deep: number, x: number, y: number, z: number, turn = 0) =>
    solid.add(bar(long - 0.05, high - 0.04, deep + (next() - 0.5) * 0.16).rotateY(turn + (next() - 0.5) * 0.02).translate(x, y + high / 2, z), pick());
  const { half, thick, gate, towers, tower, stairs, columns, high } = FORT;

  for (const side of SIDES) {
    const turn = side === 'left' || side === 'right' ? Math.PI / 2 : 0;
    const reach = half - tower + 0.6;
    const spans = side === 'gate' ? [[-reach, -gate.pier + 0.1], [gate.pier - 0.1, reach]] as const : [[-reach, reach]] as const;
    for (const [from, to] of spans) {
      for (let row = 0; row * COURSE < high + 2; row += 1) {
        const y = row * COURSE;
        for (let at = from - (row % 2) * LONG * 0.5; at < to; at += LONG) {
          const [a, b] = [Math.max(from, at), Math.min(to, at + LONG)];
          const middle = (a + b) / 2;
          if (b - a < 0.2 || y + COURSE * 0.6 > wallHigh(side, middle)) continue;
          const [x, z] = onSide(side, middle);
          lay(b - a, COURSE, thick, x, y, z, turn);
        }
      }
      // The teeth along the top, where the wall is whole.
      for (let at = from + 1; at < to - 0.5; at += 2.6) {
        const top = Math.floor((wallHigh(side, at) + 0.32) / COURSE) * COURSE;
        if (top < high - 0.9 || next() < 0.25) continue;
        const [x, z] = onSide(side, at);
        lay(1.3, 1, 0.7, x + (turn ? Math.sign(x) * 0.7 : 0), top, z + (turn ? 0 : Math.sign(z) * 0.7), turn);
      }
    }
  }

  for (const { x, z, high: top } of towers) {
    solid.add(turned([[-1, tower - 0.55], [top - 1, tower - 0.6], [top - 1, 0]], 18).translate(x, 0, z), CORE);
    for (let row = 0; row * COURSE < top + 1.6; row += 1) {
      const y = row * COURSE;
      // It leans in a little on the way up, and its top is uneven.
      const wide = tower - 0.3 - y * 0.03 + (y > top - 0.9 ? 0.25 : 0);
      for (let i = 0; i < 16; i += 1) {
        const angle = ((i + (row % 2) * 0.5) / 16) * Math.PI * 2;
        const ends = top + 0.9 * Math.sin(angle * 2 + x) + 0.5 * Math.sin(angle * 5 + z);
        if (y + COURSE * 0.5 > ends && !(top > 8 && y < top + 0.9 && i % 2 === 0)) continue;
        lay(1.52, COURSE, 0.9, x + Math.cos(angle) * wide, y, z + Math.sin(angle) * wide, Math.PI / 2 - angle);
      }
    }
    // Slits to shoot through, on the outside.
    for (const aside of [-0.6, 0.6]) {
      const angle = Math.atan2(z, x) + aside;
      for (const y of [3.4, 7.4]) if (y < top - 2) solid.add(bar(0.3, 1.5, 0.3).rotateY(Math.PI / 2 - angle).translate(x + Math.cos(angle) * (tower + 0.1 - y * 0.03), y, z + Math.sin(angle) * (tower + 0.1 - y * 0.03)), HOLE);
    }
  }

  // The gatehouse: two piers, and an arch of wedges between them.
  const { wide, spring, pier, deep, high: gateTop } = gate;
  for (const side of [-1, 1]) {
    solid.add(bar(pier - wide - 0.5, gateTop - 0.6, deep - 0.6).translate((side * (wide + pier)) / 2, (gateTop - 0.6) / 2, -half), CORE);
  }
  const face = deep / 2 - 0.35;
  for (let row = 0; row * COURSE < gateTop; row += 1) {
    const y = row * COURSE;
    const up = Math.max(0, y + COURSE * 0.5 - spring);
    /** Half the opening at this height, with the wedges around it. */
    const open = up > wide + 1 ? 0 : up > 0 ? Math.sqrt((wide + 1) ** 2 - up ** 2) : wide;
    for (let at = -pier - (row % 2) * 0.8; at < pier; at += 1.6) {
      const [a, b] = [Math.max(-pier, at), Math.min(pier, at + 1.6)];
      for (const [from, to] of open === 0 ? [[a, b]] as const : [[a, Math.min(b, -open)], [Math.max(a, open), b]] as const) {
        if (to - from < 0.15) continue;
        for (const front of [-1, 1]) lay(to - from, COURSE, 0.7, (from + to) / 2, y, -half + front * face);
      }
    }
    for (const side of [-1, 1]) {
      for (let k = -1; k <= 1; k += 1) {
        lay(1.4, COURSE, 0.6, side * (pier - 0.3), y, -half + k * 1.35, Math.PI / 2);
        if (y + COURSE <= spring + 0.1) lay(1.4, COURSE, 0.6, side * (wide + 0.3), y, -half + k * 1.35, Math.PI / 2);
      }
    }
  }
  const WEDGES = 17;
  for (let i = 0; i < WEDGES; i += 1) {
    const angle = ((i + 0.5) / WEDGES) * Math.PI;
    const far = wide + 0.5 + (i === 8 ? 0.15 : 0);
    solid.add(bar(1.05 + (i === 8 ? 0.4 : 0), (Math.PI * far) / WEDGES - 0.04, deep + 0.3 + (next() - 0.5) * 0.15).rotateZ(angle).translate(Math.cos(angle) * far, spring + Math.sin(angle) * far, -half), i % 2 ? STONES[2]! : STONES[0]!);
  }
  solid.add(bar(pier * 2 - 1, 0.5, deep - 0.8).translate(0, gateTop - 0.6, -half), CORE);
  for (let x = -pier + 0.7; x < pier; x += 2.1) if (next() > 0.2) for (const front of [-1, 1]) lay(1.2, 1.1, 0.7, x, gateTop - 0.2, -half + front * face);
  // A coat of arms above it: a shield with a cross.
  solid.add(skin((u, v, out) => {
    const y = 1.1 - 2.2 * u;
    out.set((v - 0.5) * 1.7 * (y > 0 ? 1 : Math.sqrt(Math.max(0, 1 - (y / 1.1) ** 2))), 11.9 + y * 0.75, -half - deep / 2 - 0.22);
  }, 10, 6), stone('#a89f86', 0.4));
  solid.add(bar(0.22, 1.4, 0.12).translate(0, 11.95, -half - deep / 2 - 0.28), STONES[3]!).add(bar(1.2, 0.22, 0.12).translate(0, 12.1, -half - deep / 2 - 0.28), STONES[3]!);

  const steps = 15;
  for (let i = 0; i < steps; i += 1) {
    const top = ((i + 1) / steps) * high;
    const run = (stairs.from - stairs.to) / steps;
    solid.add(bar(stairs.wide, top, run + 0.02).translate(stairs.x, top / 2, stairs.from - (i + 0.5) * run), STONES[i % 5]!);
  }

  columns.z.forEach((z, i) => {
    const tall = columns.tall[i]!;
    const x = columns.x;
    const shaft = (long: number) => turned([[0, 0.62], [0.3, 0.62], [0.32, 0.46], [long * 0.5, 0.45], [long, 0.4], [long, 0]], 12);
    solid.add(bar(1.5, 0.35, 1.5).translate(x, 0.1, z), STONES[2]!).add(shaft(tall).translate(x, 0.27, z), STONES[2]!);
    if (tall > 5) solid.add(bar(1.3, 0.4, 1.3).translate(x, tall + 0.4, z), STONES[0]!);
    // What fell off the short ones lies beside them.
    else solid.add(shaft(2.6).rotateZ(1.5).rotateY(0.5 + i).translate(x - 0.6, 0.4, z + 1.3), STONES[2]!);
  });
  solid.add(bar(0.9, 0.7, 5.8).translate(columns.x, 5.95, -6.75), STONES[4]!);

  // The well in the yard, with a stone rim and a beam across.
  for (let i = 0; i < 12; i += 1) for (const y of [0, 0.5]) lay(0.78, 0.5, 0.45, Math.cos(i * 0.5236 + y) * 1.35, y, 5 + Math.sin(i * 0.5236 + y) * 1.35, Math.PI / 2 - i * 0.5236 - y);
  solid.add(turned([[0.55, 1.2], [0.55, 0]], 12).translate(0, 0, 5), HOLE);

  // Stones that have fallen, most of them where the wall is down.
  for (let i = 0; i < 90; i += 1) {
    const [x, z] = i < 60 ? [-2 + (next() + next() - 1) * 9, half + (next() + next() - 1) * 5.5] : [(next() - 0.5) * 50, (next() - 0.5) * 50];
    if (i >= 60 && Math.abs(x) < 7 && z < -8) continue;
    const size = 0.5 + next() * 0.6;
    solid.add(bar(size * 1.7, size, size * 1.2).rotateX(next() * 3).rotateY(next() * 3).translate(x, size * 0.25 + (i < 60 ? Math.max(0, 0.9 - Math.abs(z - half) * 0.35) : 0), z), pick());
  }

  // Guns on the walls and in the yard, and balls in a heap.
  const guns: [x: number, y: number, z: number, turn: number][] = [[-8, 0, -11, 1.9], [8.5, 0, 12, -0.7], [-10.5, 0, 12.5, -2.2]];
  for (const [x, y, z, turn] of guns) solid.join(cannon().rotateY(turn).translate(x, y - 0.05, z));
  solid.join(cannon(false).rotateY(0.9).rotateZ(0.12).translate(5.5, 0.05, 24.5));
  const iron: Finish = { colour: '#3b362f', roughness: 0.8, metalness: 0.3, wear: 1 };
  [[0, 3], [1, 2], [2, 1]].forEach(([layer, wide_]) => {
    for (let i = 0; i < wide_!; i += 1) for (let j = 0; j < wide_!; j += 1) solid.add(turned([[-0.19, 0], [-0.13, 0.14], [0, 0.19], [0.13, 0.14], [0.19, 0]], 8).translate(-6 + (i - wide_! / 2) * 0.39, 0.15 + layer! * 0.28, -9 + (j - wide_! / 2) * 0.39), iron);
  });
  // What is left of the gate: a chain on each side, and an oak door that has fallen in.
  for (const side of [-1, 1]) for (let i = 0; i < 9; i += 1) solid.add(bar(i % 2 ? 0.05 : 0.2, 0.3, i % 2 ? 0.2 : 0.05).translate(side * (wide - 0.25), 7 - i * 0.24, -half - 1.8), iron);
  const oak: Finish = { colour: '#54422e', roughness: 0.9, metalness: 0, wear: 0.9 };
  for (let i = 0; i < 6; i += 1) solid.add(bar(0.62, 0.16, 5.4 - (i % 3) * 0.6).rotateY(0.35).translate(-4.6 + i * 0.6, 0.14, -13.4 - i * 0.22), oak);
  for (const z of [-1.4, 1.4]) solid.add(beam([-4.9, 0.27, -13 + z], [-1.4, 0.27, -14.3 + z], 0.22, 0.08), iron);
  solid.add(rod([-0.95, 0.9, 5], [0.95, 0.9, 5], 0.09, 6), oak);

  // Colour on the old stones.
  for (let i = 0; i < 46; i += 1) {
    const side = SIDES[i % 4]!;
    const along = (next() - 0.5) * 28;
    if (side === 'gate' && Math.abs(along) < pier) continue;
    const [x, z] = onSide(side, along);
    const top = Math.floor((wallHigh(side, along) + 0.32) / COURSE) * COURSE;
    const place = [x + (next() - 0.5) * 1.2, top, z + (next() - 0.5) * 1.2] as const;
    if (i % 3) coral(solid, place, 1.1 + next() * 1.2, next);
    else anemone(solid, place, 1.2 + next(), next);
  }
  for (const [x, y, z] of [[-6.5, gateTop, -20.6], [6.8, gateTop, -20.6], [2, gateTop, -20.5], [0.5, 1, 6.3], [-19, 11.8, -19], [18, 8, -20], [13.9, 2.4, 0.2]] as const) coral(solid, [x, y, z], 2, next);

  const plants = [[-13, -13, 1.1], [12, -14, 0.9], [-23.5, 4, 1.3], [-24, -8, 1], [24, 7, 1.2], [23.5, -5, 1.4], [11, 23.5, 1.2], [-12, 24, 1.4], [-12.5, 4.5, 0.8], [10, -24, 1.1], [-14.5, -24, 1.4]] as const;
  return together([swaying(solid.build()), ...plants.map(([x, z, size], i) => kelp().scale(size, size * 1.2, size).rotateY(i).translate(x, -0.1, z))]);
}
