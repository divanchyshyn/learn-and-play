/** The breakwater, the mast and the boards, measured from the middle of the line of flags on the ground of the breakwater. */
import { BufferAttribute, BufferGeometry, CanvasTexture, DodecahedronGeometry, SRGBColorSpace } from 'three';
import { finish, paint, Solid } from '../../three';
import type { Point } from '../../three';
import { bar, box, cable, pipe, rod, turned } from '../../three/shapes';
import { CLOTH, DESIGNS } from './flags';
import { ROW } from './rules';
import type { Sign } from './rules';

export const FLAG = { wide: 1, high: 0.84, apart: 1.14 } as const;
/** The tops of the two lines of flags, above the ground of the breakwater. */
const LINES = [4.5, 3.05] as const;
export const POSTS = 3.85;
/** The middle of the boards, and the rail that they hang from. */
export const BOARD = { y: 3.1, high: 0.95, rail: 4.05 } as const;

/** Where the flag with this place in the line flies: the middle of its top edge. */
export const flagAt = (place: number): Point => [((place % ROW) - (ROW - 1) / 2) * FLAG.apart, LINES[Math.floor(place / ROW)]!, 0];

export const boardStep = (count: number): number => Math.min(1.4, 7.3 / count);
export const boardAt = (place: number, count: number): Point => [(place - (count - 1) / 2) * boardStep(count), BOARD.y, 0];

const white = finish.painted('#dcdcd2', 0.5);
const red = finish.painted('#9a3022', 0.55);
const dark = finish.darkSteel;
const rope = finish.rope;

/** The mast at one end, a post at the other, and the locker for the flags at the foot of the mast. */
export function mast(): BufferGeometry {
  const solid = new Solid();
  const [x, post] = [-POSTS, POSTS];
  solid.add(turned([[0, 0.34], [0.22, 0.34], [0.22, 0.2], [0.34, 0.17]], 18).translate(x, 0, 0), dark);
  solid.add(rod([x, 0, 0], [x, 3.4, 0], 0.14, 16), white).add(rod([x, 3.4, 0], [x, 5.4, 0], 0.11, 14), red).add(rod([x, 5.4, 0], [x, 6.7, 0], 0.075, 12), white);
  solid.add(turned([[0, 0.14], [0.06, 0.14], [0.1, 0.04], [0.16, 0]], 14).translate(x, 6.7, 0), finish.bronze);
  solid.add(rod([x - 0.95, 5.5, 0], [x + 0.95, 5.5, 0], 0.05, 10), white);
  for (const end of [-0.95, 0.95]) solid.add(cable([[x + end, 5.5, 0], [x + end * 0.55, 2.8, -0.5], [x + end * 0.9, 0.1, -0.9]], 0.012), rope);
  solid.add(cable([[x, 6.65, 0], [x + 2.2, 5.2, -1.4], [x + 3.4, 0.1, -1.9]], 0.014), rope);
  // The ladder up the back.
  for (const side of [-0.16, 0.16]) solid.add(rod([x + side, 0.1, -0.24], [x + side, 5.2, -0.2], 0.02), dark);
  for (let y = 0.4; y < 5.2; y += 0.32) solid.add(rod([x - 0.16, y, -0.23], [x + 0.16, y, -0.23], 0.016), dark);
  solid.add(turned([[0, 0.24], [0.14, 0.24], [0.14, 0.14], [0.2, 0.13]], 16).translate(post, 0, 0), dark);
  solid.add(rod([post, 0, 0], [post, 4.85, 0], 0.09, 14), white);
  solid.add(turned([[0, 0.11], [0.08, 0.09], [0.12, 0]], 12).translate(post, 4.85, 0), finish.bronze);
  solid.add(cable([[post, 4.8, 0], [post + 0.5, 2.4, -0.6], [post + 0.8, 0.1, -1]], 0.012), rope);
  // The locker with its flags rolled up, and its lid up.
  solid.add(box(1.3, 0.62, 0.62, 0.05).translate(x + 1.05, 0.36, -0.55), finish.painted('#1f4a44', 0.55));
  solid.add(box(1.34, 0.08, 0.66, 0.02).rotateX(-1.25).translate(x + 1.05, 0.93, -0.95), finish.painted('#1f4a44', 0.55));
  ['#a8281b', '#1c4d7d', '#e0a11f', '#1d6249', '#ece7d8'].forEach((colour, i) => {
    solid.add(rod([x + 0.62 + i * 0.22, 0.68, -0.82], [x + 0.62 + i * 0.22, 0.72, -0.32], 0.09, 10), finish.painted(colour, 0.2));
  });
  // Bollards and a life ring by the post.
  solid.add(turned([[0, 0.19], [0.06, 0.19], [0.1, 0.12], [0.36, 0.11], [0.42, 0.18], [0.48, 0.14], [0.5, 0]], 16).translate(post - 0.9, 0, -0.7), dark);
  solid.add(rod([post - 2, 0, -1.2], [post - 2, 1.1, -1.2], 0.04), white);
  const ring: Point[] = Array.from({ length: 17 }, (_, i) => [post - 2 + Math.cos((i / 16) * Math.PI * 2) * 0.28, 1.05 + Math.sin((i / 16) * Math.PI * 2) * 0.28, -1.14]);
  solid.add(pipe(ring, 0.065, 0.05, 8), finish.painted('#c04a1c', 0.4));
  return solid.build();
}

/** The two lines that the flags fly from, or the rail and the chains of the boards. */
export function rigging(flags: number, boards: number): BufferGeometry {
  const solid = new Solid();
  if (boards === 0) {
    for (let row = 0; row < Math.ceil(flags / ROW); row += 1) {
      const y = LINES[row]! + 0.012;
      solid.add(rod([-POSTS, y, 0], [POSTS, y, 0], 0.014, 6), rope);
    }
  } else {
    solid.add(rod([-POSTS, BOARD.rail, 0], [POSTS, BOARD.rail, 0], 0.06, 10), dark);
    const half = boardStep(boards) * 0.3;
    for (let i = 0; i < boards; i += 1) {
      const [x] = boardAt(i, boards);
      for (const side of [-half, half]) solid.add(rod([x + side, BOARD.y + BOARD.high / 2, 0], [x + side, BOARD.rail, 0], 0.016, 6), dark);
    }
  }
  return solid.build();
}

/** Rocks that break the sea along the front of the breakwater. The same every time. */
export function rocks(): BufferGeometry {
  const solid = new Solid();
  // Blue grey, as the low sun makes any other stone look like rust.
  const greys = ['#46545c', '#58656b', '#38454e'].map((colour) => finish.painted(colour, 0.8));
  for (let i = 0; i < 120; i += 1) {
    const x = -8 + ((i * 7.3) % 16);
    const size = 0.3 + ((i * 37) % 11) / 32;
    const row = i % 3;
    const stone = new DodecahedronGeometry(size);
    stone.scale(1.25, 0.75, 1).rotateY(i * 2.4).rotateZ(((i % 5) - 2) * 0.22);
    solid.add(stone.translate(x, -1.55 + row * 0.45, 2.35 - row * 0.42), greys[i % 3]!);
  }
  return solid.build();
}

/** The steel box of a board. Its number is lit on its front. */
export function casing(): BufferGeometry {
  const solid = new Solid();
  solid.add(box(1, BOARD.high, 0.14, 0.04), finish.painted(paint.hullBlue, 0.4));
  solid.add(bar(0.84, BOARD.high - 0.18, 0.02).translate(0, 0, 0.07), finish.painted('#0b1216', 0.1));
  for (const x of [-0.45, 0.45]) {
    for (const y of [-0.42, 0.42]) solid.add(rod([x, y, 0.06], [x, y, 0.09], 0.022, 6), finish.steel);
  }
  return solid.build();
}

/** A frame round a place in the line: empty, or the one that is to be filled. */
export function frame(): BufferGeometry {
  const solid = new Solid();
  const [w, h] = [FLAG.wide / 2 + 0.03, FLAG.high];
  for (const x of [-w, w]) solid.add(bar(0.035, h + 0.07, 0.03).translate(x, -h / 2 - 0.02, 0), finish.steel);
  for (const y of [-0.015, -h - 0.04]) solid.add(bar(w * 2, 0.035, 0.03).translate(0, y, 0), finish.steel);
  const plain = solid.build();
  plain.deleteAttribute('finish');
  plain.deleteAttribute('color');
  return plain;
}

/** The cloth of one flag: the shapes of its sign, the weave, and a hem with two eyes at the hoist. */
export function cloth(sign: Sign): CanvasTexture {
  const scale = 24;
  const canvas = document.createElement('canvas');
  canvas.width = CLOTH.wide * scale;
  canvas.height = CLOTH.high * scale;
  const context = canvas.getContext('2d')!;
  const { field, ink, shapes } = DESIGNS[sign];
  context.fillStyle = field;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = ink;
  for (const shape of shapes) {
    context.beginPath();
    if ('circle' in shape) context.arc(shape.circle[0] * scale, shape.circle[1] * scale, shape.circle[2] * scale, 0, Math.PI * 2);
    else shape.points.forEach(([x, y], i) => (i === 0 ? context.moveTo(x * scale, y * scale) : context.lineTo(x * scale, y * scale)));
    context.fill();
  }
  for (let y = 0; y < canvas.height; y += 3) {
    context.fillStyle = y % 2 === 0 ? 'rgb(255 255 255 / 7%)' : 'rgb(0 0 0 / 9%)';
    context.fillRect(0, y, canvas.width, 1);
  }
  for (let x = 0; x < canvas.width; x += 3) {
    context.fillStyle = 'rgb(0 0 0 / 5%)';
    context.fillRect(x, 0, 1, canvas.height);
  }
  context.strokeStyle = 'rgb(20 16 8 / 35%)';
  context.lineWidth = 7;
  context.strokeRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#c9a45a';
  for (const x of [12, canvas.width - 12]) {
    context.beginPath();
    context.arc(x, 11, 5, 0, Math.PI * 2);
    context.fill();
  }
  const made = new CanvasTexture(canvas);
  made.colorSpace = SRGBColorSpace;
  made.anisotropy = 4;
  return made;
}

/** The points of a flag as it hangs from its top edge, and its triangles. Each flag has its own, to move them. */
export const MESH = { along: 12, down: 6 } as const;

export function flagGeometry(): BufferGeometry {
  const { along, down } = MESH;
  const count = (along + 1) * (down + 1);
  const uv = new Float32Array(count * 2);
  const index: number[] = [];
  for (let j = 0, k = 0; j <= down; j += 1) {
    for (let i = 0; i <= along; i += 1, k += 2) {
      uv[k] = i / along;
      uv[k + 1] = 1 - j / down;
    }
  }
  for (let j = 0; j < down; j += 1) {
    for (let i = 0; i < along; i += 1) {
      const a = j * (along + 1) + i;
      const b = a + along + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/**
 * Where the points of a flag are now. It waves in the wind, more the further from the line, and one that is limp hangs in
 * folds, narrow and low. `limp` goes from 0 to 1. Runs in every picture: no objects.
 */
export function shapeFlag(geometry: BufferGeometry, time: number, phase: number, limp: number): void {
  const { along, down } = MESH;
  const place = geometry.getAttribute('position') as BufferAttribute;
  const points = place.array as Float32Array;
  const { wide, high } = FLAG;
  const flies = 1 - limp;
  for (let j = 0, k = 0; j <= down; j += 1) {
    const low = j / down;
    for (let i = 0; i <= along; i += 1, k += 3) {
      const u = i / along;
      const wave = Math.sin(u * 7 - time * 5.2 + phase + low * 1.3);
      const free = 0.25 + 0.75 * low;
      points[k] = (u - 0.5) * wide * (1 - limp * (0.12 + 0.5 * low)) + flies * low * 0.06;
      points[k + 1] = -low * high * (1 + limp * 0.18) + flies * wave * 0.035 * low;
      points[k + 2] = flies * wave * 0.11 * free * (0.3 + u * 0.7) + limp * Math.sin(u * 15 + phase) * 0.11 * free;
    }
  }
  place.needsUpdate = true;
  geometry.computeVertexNormals();
}
