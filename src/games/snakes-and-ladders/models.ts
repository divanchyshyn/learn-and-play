import { CanvasTexture, SRGBColorSpace } from 'three';
import type { BufferGeometry } from 'three';
import { finish, paint, Solid } from '../../three';
import type { Point } from '../../three';
import { bar, beam, box, cable, corrugated, rod, skin, turned } from '../../three/shapes';
import { placeOf, WIDE } from './rules';
import type { Board, Link } from './rules';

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
  return solid.build();
}

/**
 * The painted squares as one picture, and their numbers as another. The numbers
 * are shown in front of the ladders and hoses, so that all can be read.
 */
export function boardPicture(size: Size, shows: 'squares' | 'numbers'): CanvasTexture {
  const rows = size / WIDE;
  const wide = 128;
  const high = wide * tall(size);
  const canvas = document.createElement('canvas');
  canvas.width = WIDE * wide;
  canvas.height = rows * high;
  const context = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const draw = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (let square = 1; square <= size; square += 1) {
      const [column, row] = placeOf(square);
      const [x, y] = [column * wide, (rows - 1 - row) * high];
      const light = (column + row) % 2 === 0;
      const ground = square === size ? '#1d6343' : light ? '#d9d6c9' : '#a9b7ba';
      if (shows === 'squares') {
        context.fillStyle = ground;
        context.fillRect(x, y, wide, high);
        context.strokeStyle = 'rgba(20, 30, 36, 0.35)';
        context.lineWidth = 3;
        context.strokeRect(x, y, wide, high);
        continue;
      }
      context.fillStyle = square === size ? '#ffffff' : '#14242c';
      context.font = `600 ${size === 20 ? 62 : 54}px 'Lexend Variable', sans-serif`;
      context.textAlign = 'left';
      context.textBaseline = 'top';
      context.strokeStyle = ground;
      context.lineWidth = 14;
      context.lineJoin = 'round';
      context.strokeText(String(square), x + 17, y + 11);
      context.fillText(String(square), x + 17, y + 11);
    }
    texture.needsUpdate = true;
  };
  draw();
  // Drawn once more when the font has arrived.
  void document.fonts?.load("600 54px 'Lexend Variable'", '0123').then(draw);
  return texture;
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
    for (const t of [0.08, 0.92]) solid.add(rod(point(t, side, 0), point(t, side), 0.025, 6), dark);
  }
  const rungs = Math.round(long / 0.27);
  for (let i = 1; i < rungs; i += 1) solid.add(rod(point(i / rungs, -1), point(i / rungs, 1), 0.02, 6), steel);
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
  solid.add(cable(line, 0.085, 70, 10), finish.painted('#b3341c', 0.35));
  // Brass couplings at both ends, and clamps on the way.
  const coupling = () => turned([[-0.09, 0], [-0.09, 0.13], [-0.03, 0.15], [0.05, 0.13], [0.09, 0.15], [0.12, 0.12], [0.12, 0]], 18).rotateX(Math.PI / 2);
  for (const end of [line[0]!, line.at(-1)!]) solid.add(coupling().translate(...end), finish.bronze);
  for (let i = 5; i < line.length - 3; i += 6) solid.add(box(0.26, 0.06, 0.2, 0.02).translate(line[i]![0], line[i]![1], 0.1), steel);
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
    for (const y of [-0.17, 0, 0.17]) solid.add(rod([side * 0.2, y, 0.02], [side * 0.275, y, 0.02], 0.05, 10), steel);
    for (let i = -4; i <= 4; i += 1) solid.add(bar(0.14, 0.018, 0.02).translate(side * 0.2, i * 0.052, 0.165), dark);
  }
  solid.add(box(0.29, 0.44, 0.16, 0.04).translate(0, 0, 0.14), body);
  solid.add(skin((u, v, out) => out.set((u - 0.5) * 0.22, 0.02 + v * 0.15, 0.225), 1, 1), finish.painted('#22292d', 0.1));
  solid.add(turned([[0, 0.05], [0.05, 0.05], [0.06, 0.035], [0.06, 0]], 16).rotateX(Math.PI / 2).translate(0, 0.095, 0.22), finish.glass);
  solid.add(rod([-0.09, -0.12, 0.22], [-0.09, -0.12, 0.3], 0.012, 6), dark).add(rod([-0.09, -0.12, 0.3], [0.07, 0.27, 0.3], 0.01, 6), dark);
  for (const x of [-0.08, 0.08]) solid.add(turned([[0, 0.028], [0.03, 0.028], [0.035, 0]], 10).rotateX(-Math.PI / 2 + 0.3).translate(x, 0.225, 0.17), finish.bronze);
  return solid.build();
}

/** The way as it was counted: a chalk line with a dot for each jump. */
export function trail(points: readonly Point[]): BufferGeometry {
  const solid = new Solid();
  const chalk = finish.painted('#ff7a1a', 0);
  points.forEach((point, i) => {
    const last = i === points.length - 1;
    solid.add(turned([[-0.02, 0], [-0.02, last ? 0.2 : 0.1], [0.02, last ? 0.2 : 0.1], [0.02, 0]], 20).rotateX(Math.PI / 2).translate(...point), last ? finish.painted('#1d8a55', 0) : chalk);
    if (i > 0) solid.add(beam(points[i - 1]!, point, 0.055, 0.02), chalk);
  });
  return solid.build();
}
