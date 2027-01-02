import { BufferAttribute, BufferGeometry, CanvasTexture, Color, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, paint, Solid } from '../../three';
import type { Point } from '../../three';
import { bar, beam, box, cable, corrugated, rod, skin, turned } from '../../three/shapes';
import { hasNumber, placeOf, WIDE } from './rules';
import type { Board, Link, Way } from './rules';

/** The ship's side stands at z = 0 and faces +z. The quay in front of it is 2 m above the sea. */
export const QUAY_TOP = 2;
/** The lowest edge of the board. */
export const FOOT = 2.45;

type Size = Board['size'];

/** With only two rows they are higher, so that the squares are easy to hit. */
export const tall = (size: Size): number => (size === 20 ? 2 : 1);
export const boardTop = (size: Size): number => FOOT + (size / WIDE) * tall(size);

/** The middle of a square. */
export function middleOf(size: Size, square: number): [x: number, y: number] {
  const [column, row] = placeOf(square);
  return [column - WIDE / 2 + 0.5, FOOT + (row + 0.5) * tall(size)];
}

const steel = finish.steel;
const dark = finish.darkSteel;
const white = finish.painted(paint.white, 0.4);

/** The side of a moored ship, with a rail on top and fenders below. */
export function ship(size: Size): BufferGeometry {
  const solid = new Solid();
  const top = boardTop(size) + 0.75;
  const red = finish.painted(paint.hullRed, 0.75);
  const blue = finish.painted(paint.hullBlue, 0.65);
  solid.add(bar(44, 2.6, 0.5).translate(0, 0.4, -0.27), red);
  solid.add(bar(44, top - 1.7, 0.5).translate(0, (top + 1.7) / 2, -0.27), blue);
  solid.add(box(44, 0.16, 0.24, 0.05).translate(0, 1.75, 0.02), dark).add(box(44, 0.14, 0.7, 0.04).translate(0, top, -0.25), white);
  // Where the plates are welded together, beside the board.
  for (const x of [-19, -16, -13, -10, -7, 7, 10, 13, 16, 19]) solid.add(bar(0.05, top - 1.8, 0.03).translate(x, (top + 1.8) / 2, 0), blue);
  for (let y = 4; y < top; y += 2.4) for (const side of [-1, 1]) solid.add(bar(16, 0.05, 0.03).translate(side * 14, y, 0), blue);
  // Weld seams with their small beads, rows of rivets, and steel plates that wear instead of the hull.
  for (const x of [-16, -13, -10, -7, 7, 10, 13, 16]) for (let y = 2; y < top - 0.2; y += 0.28) solid.add(bar(0.075, 0.2, 0.02).translate(x, y, 0.014), blue);
  for (let x = -16; x <= 16; x += 0.5) solid.add(turned([[0, 0.032], [0.014, 0.024], [0.02, 0]], 8).rotateX(Math.PI / 2).translate(x, top - 0.18, -0.02), blue);
  // Scuppers that drain the deck, a draught scale and an anchor line to the quay.
  for (const x of [-11.5, -6.2, 6.2, 11.5]) solid.add(turned([[0, 0.16], [0.04, 0.16], [0.05, 0.13], [0.01, 0.1], [0.01, 0]], 20).rotateX(Math.PI / 2).translate(x, top - 0.45, -0.02), dark);
  for (const side of [-1, 1]) {
    const x = side * 5.75;
    for (let k = 0; k < 12; k += 1) solid.add(bar(k % 5 ? 0.16 : 0.34, 0.03, 0.01).translate(x, FOOT + k * 0.2, -0.016), white);
    solid.add(box(0.5, 0.24, 0.12, 0.05).translate(side * 6.2, top + 0.08, 0.02), dark);
    solid.add(cable([[side * 6.2, top + 0.08, 0.1], [side * 6.6, top - 1.2, 1], [side * 7.6, QUAY_TOP + 0.3, 2.2]], 0.05, 18, 7), finish.rope);
  }
  // The rail.
  for (let x = -20; x <= 20; x += 1.6) solid.add(rod([x, top, -0.35], [x, top + 1.05, -0.35], 0.03, 6), white);
  for (const y of [0.35, 0.7, 1.05]) solid.add(rod([-21, top + y, -0.35], [21, top + y, -0.35], 0.026, 6), white);
  // Containers on the deck behind it.
  for (const [x, colour] of [[-14.2, '#8a4a24'], [-7.6, '#3f5f58'], [-1, '#7a2b20'], [5.6, '#2f4d68'], [12.2, '#8d7a3a']] as const) {
    const side = finish.painted(colour, 0.65);
    solid.add(corrugated(6.06, 2.45).translate(x - 3.03, top + 0.1, -3.4), side).add(bar(6.06, 0.12, 2.4).translate(x, top + 2.6, -4.6), side);
    for (const end of [-3, 3]) solid.add(bar(0.14, 2.5, 0.14).translate(x + end, top + 1.3, -3.36), side);
  }
  // A steel frame around the board.
  const [low, high] = [FOOT - 0.07, boardTop(size) + 0.07];
  for (const y of [low, high]) solid.add(box(WIDE + 0.28, 0.14, 0.1, 0.02).translate(0, y, 0.04), dark);
  for (const x of [-WIDE / 2 - 0.07, WIDE / 2 + 0.07]) solid.add(box(0.14, high - low, 0.1, 0.02).translate(x, (low + high) / 2, 0.04), dark);
  // Bolts all the way round it, and plates over the corners.
  const bolt = (x: number, y: number) => solid.add(turned([[0, 0.036], [0.01, 0.036], [0.01, 0.024], [0.03, 0.024], [0.03, 0]], 6).rotateX(Math.PI / 2).translate(x, y, 0.088), steel);
  for (let k = 0; k <= WIDE; k += 1) for (const y of [low, high]) bolt(k - WIDE / 2, y);
  for (let y = low + 0.57; y < high - 0.3; y += 0.5) for (const x of [-WIDE / 2 - 0.07, WIDE / 2 + 0.07]) bolt(x, y);
  return solid.build();
}

/** Pixels of one square on the painted board, and where its number stands in it. */
const PIXELS = 128;
const NUMBER = { x: 17, y: 11, tab: [7, 5, 64] } as const;
const tabOf = (square: number): number => (square > 99 ? 120 : square > 9 ? 92 : 56);

/**
 * The painted squares as one picture, and their numbers as another. The numbers are shown in front of the ladders and hoses, so that
 * all can be read. `lit` has every number as a small display, for the squares that light up.
 */
export function boardPicture({ size, shows }: Pick<Board, 'size' | 'shows'>, what: 'squares' | 'numbers' | 'lit'): CanvasTexture {
  const rows = size / WIDE;
  const high = PIXELS * tall(size);
  const sharp = what === 'lit' ? 0.75 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = WIDE * PIXELS * sharp;
  canvas.height = rows * high * sharp;
  const context = canvas.getContext('2d')!;
  context.scale(sharp, sharp);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const draw = () => {
    context.clearRect(0, 0, WIDE * PIXELS, rows * high);
    for (let square = 1; square <= size; square += 1) {
      const [column, row] = placeOf(square);
      const [x, y] = [column * PIXELS, (rows - 1 - row) * high];
      const light = (column + row) % 2 === 0;
      const ground = square === size ? '#1d6343' : light ? '#d9d6c9' : '#a9b7ba';
      if (what === 'squares') {
        context.fillStyle = ground;
        context.fillRect(x, y, PIXELS, high);
        context.strokeStyle = 'rgba(20, 30, 36, 0.35)';
        context.lineWidth = 3;
        context.strokeRect(x, y, PIXELS, high);
        continue;
      }
      context.font = `600 ${size === 20 ? 62 : 54}px 'Lexend Variable', sans-serif`;
      context.textAlign = 'left';
      context.textBaseline = 'top';
      if (what === 'lit') {
        context.fillStyle = '#0b1318';
        context.beginPath();
        context.roundRect(x + NUMBER.tab[0], y + NUMBER.tab[1], tabOf(square) - 2, NUMBER.tab[2], 8);
        context.fill();
        context.fillStyle = '#ffbe55';
      } else {
        if (!hasNumber({ size, shows }, square)) continue;
        context.fillStyle = square === size ? '#ffffff' : '#14242c';
        context.strokeStyle = ground;
        context.lineWidth = 14;
        context.lineJoin = 'round';
        context.strokeText(String(square), x + NUMBER.x, y + NUMBER.y);
      }
      context.fillText(String(square), x + NUMBER.x, y + NUMBER.y);
    }
    texture.needsUpdate = true;
  };
  draw();
  // Drawn once more when the font has arrived.
  void document.fonts?.load("600 54px 'Lexend Variable'", '0123').then(draw);
  return texture;
}

/** The displays of some squares, in the order they light up, for the picture `lit`. Six corners each. */
export function displays(size: Size, squares: readonly number[]): BufferGeometry {
  const [places, uvs] = [new Float32Array(squares.length * 18), new Float32Array(squares.length * 12)];
  const rows = size / WIDE;
  const high = tall(size);
  squares.forEach((square, i) => {
    const [column, row] = placeOf(square);
    const [x, y] = middleOf(size, square);
    for (let corner = 0; corner < 6; corner += 1) {
      const right = corner === 1 || corner === 2 || corner === 4 ? 1 : 0;
      const up = corner === 2 || corner === 4 || corner === 5 ? 1 : 0;
      places.set([x + right - 0.5, y + (up - 0.5) * high, 0], (i * 6 + corner) * 3);
      uvs.set([(column + right) / WIDE, (row + up) / rows], (i * 6 + corner) * 2);
    }
  });
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(places, 3));
  made.setAttribute('uv', new BufferAttribute(uvs, 2));
  return made;
}

/** The display of one square by itself, one metre high, to hold up above a finger. */
export function bigDisplay(size: Size, square: number): BufferGeometry {
  const [column, row] = placeOf(square);
  const high = PIXELS * tall(size);
  const [x, y, h] = NUMBER.tab;
  const w = tabOf(square) - 2;
  const [x0, x1] = [column * PIXELS + x, column * PIXELS + x + w].map((at) => at / (WIDE * PIXELS)) as [number, number];
  const top = (row + 1) * high - y;
  const [y0, y1] = [top - h, top].map((at) => at / (size / WIDE * high)) as [number, number];
  const wide = w / h / 2;
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(new Float32Array([-wide, -0.5, 0, wide, -0.5, 0, wide, 0.5, 0, -wide, 0.5, 0]), 3));
  made.setAttribute('uv', new BufferAttribute(new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]), 2));
  made.setIndex([0, 1, 2, 0, 2, 3]);
  return made;
}

/** Ladders and hoses are mounted a little to the right in their squares, so that the numbers stay free. */
const ASIDE = 0.24;
const at = (size: Size, square: number, z: number, down = 0): Point => {
  const [x, y] = middleOf(size, square);
  return [x + ASIDE, y - down, z];
};

function ladder(solid: Solid, size: Size, { from, to }: Link): void {
  const low = at(size, from, 0.2, 0.32);
  const high = at(size, to, 0.2, -0.32);
  const [dx, dy] = [high[0] - low[0], high[1] - low[1]];
  const long = Math.hypot(dx, dy);
  const across = [(dy / long) * 0.17, (-dx / long) * 0.17] as const;
  const point = (t: number, side: number, z = 0.2): Point => [low[0] + dx * t + across[0] * side, low[1] + dy * t + across[1] * side, z];
  const yellow = finish.painted('#d9a11f', 0.3);
  for (const side of [-1, 1]) {
    solid.add(beam(point(0, side), point(1, side), 0.055, 0.07), yellow);
    // It is bolted to the hull.
    for (const t of [0.08, 0.92]) {
      solid.add(rod(point(t, side, 0), point(t, side), 0.025, 8), dark);
      const [x, y] = point(t, side);
      solid.add(turned([[0, 0.055], [0.012, 0.055], [0.012, 0.03], [0.03, 0.03], [0.03, 0]], 6).rotateX(Math.PI / 2).translate(x, y, 0), steel);
      solid.add(rod([x, y, 0.23], [x, y, 0.25], 0.02, 6), steel);
    }
    // A rubber foot below and a rounded end above.
    solid.add(beam(point(-0.045 / long, side), point(0.07 / long, side), 0.075, 0.09), finish.rubber);
    solid.add(beam(point(1 - 0.03 / long, side), point(1 + 0.03 / long, side), 0.065, 0.08), dark);
  }
  const rungs = Math.round(long / 0.27);
  for (let i = 1; i < rungs; i += 1) {
    solid.add(rod(point(i / rungs, -1), point(i / rungs, 1), 0.02, 10), steel);
    // Welded to the sides, with a grip in the middle.
    for (const side of [-1, 1]) solid.add(rod(point(i / rungs, side * 0.86), point(i / rungs, side * 0.76), 0.029, 8), yellow);
    solid.add(rod(point(i / rungs, -0.5), point(i / rungs, 0.5), 0.0235, 8), dark);
  }
}

/** The middle of a hose, from its upper end to its lower. It sways like one that hangs. */
export function hoseLine(size: Size, { from, to }: Link, steps = 24): Point[] {
  const [high, low] = [at(size, from, 0.16), at(size, to, 0.16)];
  const bends = Math.max(1, Math.round((high[1] - low[1]) / 1.3));
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const t = i / steps;
    return [high[0] + (low[0] - high[0]) * t + Math.sin(t * Math.PI * bends) * 0.17, high[1] + (low[1] - high[1]) * t, 0.16];
  });
}

function hose(solid: Solid, size: Size, link: Link): void {
  const line = hoseLine(size, link);
  solid.add(cable(line, 0.085, 70, 12), finish.painted('#b3341c', 0.35));
  // A white thread woven in along the hose.
  solid.add(cable(line.map(([x, y, z]): Point => [x + 0.028, y, z + 0.08]), 0.016, 56, 5), finish.painted('#e3ddcf', 0.3));
  // Brass couplings at both ends, and clamps on the way.
  const coupling = () => turned([[-0.09, 0], [-0.09, 0.13], [-0.03, 0.15], [0.05, 0.13], [0.09, 0.15], [0.12, 0.12], [0.12, 0]], 18).rotateX(Math.PI / 2);
  for (const end of [line[0]!, line.at(-1)!]) {
    solid.add(coupling().translate(...end), finish.bronze);
    // Lugs to turn it by, and the dark opening.
    for (let k = 0; k < 3; k += 1) solid.add(box(0.07, 0.05, 0.08, 0.014).translate(0.15, 0, 0).rotateZ((k / 3) * Math.PI * 2 + 0.5).translate(end[0], end[1], end[2] + 0.03), finish.bronze);
    solid.add(turned([[0.121, 0.085], [0.13, 0.078], [0.124, 0.07]], 18).rotateX(Math.PI / 2).translate(...end), finish.bronze).add(rod([end[0], end[1], end[2] + 0.1], [end[0], end[1], end[2] + 0.1235], 0.075, 16), finish.painted('#14181a', 0));
  }
  for (let i = 5; i < line.length - 3; i += 6) solid.add(box(0.26, 0.06, 0.2, 0.02).translate(line[i]![0], line[i]![1], 0.1), steel);
  for (let i = 5; i < line.length - 3; i += 6) for (const side of [-1, 1]) solid.add(rod([line[i]![0] + side * 0.11, line[i]![1], 0.2], [line[i]![0] + side * 0.11, line[i]![1], 0.215], 0.018, 6), dark);
}

export function links(size: Size, all: readonly Link[]): BufferGeometry {
  const solid = new Solid();
  // Something must be there, also on a board without any.
  solid.add(bar(0.01, 0.01, 0.01).translate(0, FOOT, -0.1), dark);
  for (const link of all) (link.to > link.from ? ladder : hose)(solid, size, link);
  return solid.build();
}

/** A crawler that holds on to the hull with magnets: tracks on both sides, a lamp and a camera. It faces +z, half a metre wide. */
export function crawler(colour: string): BufferGeometry {
  const solid = new Solid();
  const body = finish.painted(colour, 0.12);
  for (const side of [-1, 1]) {
    solid.add(box(0.13, 0.52, 0.15, 0.06).translate(side * 0.2, 0, 0.085), finish.rubber);
    for (const y of [-0.19, -0.065, 0.065, 0.19]) {
      solid.add(rod([side * 0.2, y, 0.085], [side * 0.272, y, 0.085], 0.046, 14), steel);
      solid.add(rod([side * 0.27, y, 0.085], [side * 0.28, y, 0.085], 0.016, 6), finish.bronze);
    }
    // The links of the track, over the top and round both ends.
    for (let i = -5; i <= 5; i += 1) solid.add(bar(0.142, 0.024, 0.02).translate(side * 0.2, i * 0.043, 0.164), dark);
    for (const end of [-1, 1]) for (let k = 0; k < 4; k += 1) solid.add(bar(0.142, 0.02, 0.024).translate(0, end * 0.262, 0).translate(side * 0.2, 0, 0.03 + k * 0.036), dark);
    // A guard over the track, with its screws.
    solid.add(box(0.035, 0.44, 0.035, 0.012).translate(side * 0.155, 0, 0.19), body);
  }
  solid.add(box(0.29, 0.44, 0.16, 0.04).translate(0, 0, 0.14), body);
  solid.add(skin((u, v, out) => out.set((u - 0.5) * 0.22, 0.02 + v * 0.15, 0.225), 1, 1), finish.painted('#22292d', 0.1));
  // Screws in the corners of the hatch, ribs that cool, a cable, and a ring around the camera.
  for (const sx of [-1, 1]) for (const sy of [0.04, 0.15]) solid.add(rod([sx * 0.095, sy, 0.22], [sx * 0.095, sy, 0.232], 0.009, 6), steel);
  for (let k = 0; k < 5; k += 1) solid.add(bar(0.13, 0.011, 0.016).translate(0.04, -0.05 - k * 0.028, 0.224), dark);
  solid.add(cable([[0.1, -0.19, 0.2], [0.11, -0.2, 0.25], [0.04, -0.215, 0.262], [-0.05, -0.2, 0.25], [-0.09, -0.16, 0.225]], 0.009, 16, 5), finish.rubber);
  solid.add(turned([[0, 0.066], [0.045, 0.066], [0.055, 0.058], [0.04, 0.05]], 22).rotateX(Math.PI / 2).translate(0, 0.095, 0.22), steel);
  solid.add(turned([[0, 0.05], [0.05, 0.05], [0.06, 0.035], [0.06, 0]], 20).rotateX(Math.PI / 2).translate(0, 0.095, 0.22), finish.glass);
  solid.add(rod([-0.09, -0.12, 0.22], [-0.09, -0.12, 0.3], 0.012, 6), dark).add(rod([-0.09, -0.12, 0.3], [0.07, 0.27, 0.3], 0.01, 6), dark);
  for (const x of [-0.08, 0.08]) solid.add(turned([[0, 0.028], [0.03, 0.028], [0.035, 0]], 14).rotateX(-Math.PI / 2 + 0.3).translate(x, 0.225, 0.17), finish.bronze);
  for (const x of [-0.08, 0.08]) solid.add(turned([[0, 0.022], [0.006, 0.018], [0.009, 0]], 12).translate(x, 0.256, 0.17), { ...finish.painted('#fff1cc', 0), roughness: 0.1 });
  return solid.build();
}

/** One piece of a thing that shines by itself, in one colour. */
function shining(piece: BufferGeometry, colour: string): BufferGeometry {
  const made = new BufferGeometry();
  const place = piece.getAttribute('position');
  const { r, g, b } = new Color(colour);
  const colours = new Float32Array(place.count * 3);
  for (let i = 0; i < colours.length; i += 3) colours.set([r, g, b], i);
  made.setAttribute('position', place);
  made.setAttribute('color', new BufferAttribute(colours, 3));
  made.setIndex(piece.index);
  return made;
}

/** The way that the help shows: a dark strip with lit arrows from stop to stop. It runs to the right of the numbers. */
export function strip(size: Size, { stops }: Way, known: number): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  const point = (square: number): [number, number] => {
    const [x, y] = middleOf(size, square);
    return [x + 0.34, y - 0.28 * tall(size)];
  };
  for (let i = 0; i <= known; i += 1) pieces.push(shining(turned([[0, 0], [0, 0.13], [0.03, 0.13], [0.03, 0]], 20).rotateX(Math.PI / 2).translate(...point(stops[i]!), 0.3), '#0b1318'), shining(turned([[0, 0.08], [0.035, 0.08], [0.035, 0]], 16).rotateX(Math.PI / 2).translate(...point(stops[i]!), 0.3), '#ffae2b'));
  for (let i = 0; i < known; i += 1) {
    const [[ax, ay], [bx, by]] = [point(stops[i]!), point(stops[i + 1]!)];
    // At the end of a row the way goes on at the other side of the board. A line straight across would say something else.
    if (Math.abs(bx - ax) > 5) continue;
    pieces.push(shining(beam([ax, ay, 0.305], [bx, by, 0.305], 0.17, 0.02), '#0b1318'));
    const long = Math.hypot(bx - ax, by - ay);
    const turn = Math.atan2(by - ay, bx - ax);
    const arrows = Math.max(1, Math.round(long / 0.34) - 1);
    for (let k = 1; k <= arrows; k += 1) {
      const t = k / (arrows + 1);
      for (const side of [-1, 1]) pieces.push(shining(bar(0.13, 0.042, 0.012).rotateZ(side * -0.8).translate(-0.02, side * 0.036, 0).rotateZ(turn).translate(ax + (bx - ax) * t, ay + (by - ay) * t, 0.325), '#ffae2b'));
    }
  }
  return mergeGeometries(pieces.map((piece) => (piece.index ? piece : piece.setIndex(Array.from({ length: piece.getAttribute('position').count }, (_, i) => i)))));
}

/** The lamp at the foot of each ladder: green, and red when it is locked. */
export function lampsAt(size: Size, all: readonly Link[], locked: number | null): BufferGeometry {
  const pieces = [shining(bar(0.01, 0.01, 0.01).translate(0, FOOT, -0.1), '#000000')];
  for (const { from, to } of all) if (to > from) {
    const [x, y] = lampSpot(size, from);
    pieces.push(shining(turned([[0, 0.1], [0.05, 0.1], [0.05, 0]], 16).rotateX(Math.PI / 2).translate(x, y, 0.24), '#10181c'));
    pieces.push(shining(turned([[0, 0.066], [0.05, 0.05], [0.07, 0]], 14).rotateX(Math.PI / 2).translate(x, y, 0.28), from === locked ? '#ff2a12' : '#25d06a'));
  }
  return mergeGeometries(pieces.map((piece) => (piece.index ? piece : piece.setIndex(Array.from({ length: piece.getAttribute('position').count }, (_, i) => i)))));
}

export const lampSpot = (size: Size, square: number): [x: number, y: number] => {
  const [x, y] = middleOf(size, square);
  return [x + 0.4, y - 0.36 * tall(size)];
};

/** A red and white bar with a chain and a padlock across the foot of a ladder. */
export function barrier(size: Size, square: number): BufferGeometry {
  const solid = new Solid();
  const [x0, y] = middleOf(size, square);
  const x = x0 + ASIDE;
  for (let k = -3; k <= 3; k += 1) solid.add(box(0.13, 0.17, 0.05, 0.012).translate(x + k * 0.125, y + 0.12, 0.34), finish.painted(k % 2 ? '#f1ece0' : '#c3200f', 0.15));
  for (const side of [-1, 1]) solid.add(rod([x + side * 0.42, y + 0.12, 0.02], [x + side * 0.42, y + 0.12, 0.4], 0.04, 10), dark);
  // The chain hangs below the bar.
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    const [cx, cy] = [x - 0.4 + t * 0.8, y + 0.06 - Math.sin(t * Math.PI) * 0.2];
    solid.add(box(i % 2 ? 0.035 : 0.075, 0.05, i % 2 ? 0.075 : 0.035, 0.012).rotateZ(Math.cos(t * Math.PI) * -0.6).translate(cx, cy, 0.35), steel);
  }
  solid.add(box(0.17, 0.15, 0.08, 0.02).translate(x, y - 0.22, 0.36), finish.bronze).add(cable([[x - 0.05, y - 0.15, 0.36], [x - 0.04, y - 0.07, 0.36], [x + 0.04, y - 0.07, 0.36], [x + 0.05, y - 0.15, 0.36]], 0.016, 12, 6), steel);
  return solid.build();
}

/** A flag on a magnet foot, with a steel frame around its square. Its square is at the middle. */
export function flag(size: Size, colour: string): BufferGeometry {
  const solid = new Solid();
  const high = tall(size);
  const cloth = finish.painted(colour, 0.05);
  const [w, h] = [0.52, high / 2 + 0.02];
  for (const [thick, z, made] of [[0.13, 0.3, finish.painted('#10181c', 0)], [0.07, 0.325, cloth]] as const) {
    for (const side of [-1, 1]) solid.add(bar(w * 2 + thick, thick, 0.03).translate(0, side * h, z), made).add(bar(thick, h * 2 + thick, 0.03).translate(side * w, 0, z), made);
  }
  const [x, foot, top] = [0.4, -0.3 * high, 0.5 * high + 0.5];
  solid.add(turned([[0, 0.13], [0.06, 0.13], [0.08, 0.1], [0.08, 0]], 20).rotateX(Math.PI / 2).translate(x, foot, 0.33), dark);
  solid.add(rod([x, foot, 0.4], [x, top, 0.5], 0.028, 10), steel).add(turned([[0, 0], [0.01, 0.045], [0.05, 0.045], [0.08, 0]], 12).translate(x, top, 0.5), finish.bronze);
  // Cloth that the wind holds out, seen from both sides.
  const waves = (u: number) => 0.5 + Math.sin(u * 7) * 0.05 * u;
  solid.add(skin((u, v, out) => out.set(x + 0.02 + u * 0.62, top - 0.06 - (1 - v) * 0.42 + Math.sin(u * 5) * 0.025 - u * 0.03, waves(u)), 14, 2), cloth);
  solid.add(skin((u, v, out) => out.set(x + 0.02 + (1 - u) * 0.62, top - 0.06 - (1 - v) * 0.42 + Math.sin((1 - u) * 5) * 0.025 - (1 - u) * 0.03, waves(1 - u) - 0.01), 14, 2), cloth);
  return solid.build();
}
