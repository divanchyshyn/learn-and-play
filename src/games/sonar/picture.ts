import { CanvasTexture, SRGBColorSpace } from 'three';
import { createRng } from '../../maths';
import { letter } from './words';
import { placeOf, same } from './rules';
import type { Kind, Mark, Spot, Way, Wreck } from './rules';

/** What is painted: the chart, what is drawn and pasted on it, and the pictures of the sonar. */

const PIXELS = 1024;
/** The edge of the chart, where the letters and numbers are, as a share of its width. */
export const EDGE = 0.05;
const INNER = 1 - 2 * EDGE;

const INK = '#1d2a31';
const MAGENTA = '#8a2a5c';
const FONT = `'Lexend Variable', sans-serif`;

type Context = CanvasRenderingContext2D;

function canvasOf(wide: number, high = wide): [HTMLCanvasElement, Context] {
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  return [canvas, canvas.getContext('2d')!];
}
export function textureOf(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A small picture of chance, drawn large it is soft stains. */
function stains(seed: string, wide: number, high: number, paint: (v: number) => [number, number, number, number]): HTMLCanvasElement {
  const rng = createRng(seed);
  const [canvas, context] = canvasOf(wide, high);
  const pixels = context.createImageData(wide, high);
  for (let i = 0; i < wide * high; i += 1) pixels.data.set(paint(rng.next()), i * 4);
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/** Turns a place on the chart into pixels. */
const scaleOf = (size: number) => {
  const cell = (PIXELS * INNER) / size;
  return { cell, x: (x: number) => PIXELS * EDGE + x * cell, y: (y: number) => PIXELS * (1 - EDGE) - y * cell };
};

function rose(context: Context, compass: Readonly<Record<Way, string>>, strong: boolean): void {
  context.save();
  context.translate(PIXELS / 2, PIXELS / 2);
  context.globalAlpha = strong ? 0.5 : 0.2;
  context.strokeStyle = context.fillStyle = MAGENTA;
  const radius = PIXELS * 0.15;
  context.lineWidth = 2.5;
  for (const r of [radius, radius * 0.9]) {
    context.beginPath();
    context.arc(0, 0, r, 0, Math.PI * 2);
    context.stroke();
  }
  for (let i = 0; i < 72; i += 1) {
    const turn = (i / 72) * Math.PI * 2;
    const from = radius * (i % 6 ? 0.9 : 0.82);
    context.beginPath();
    context.moveTo(Math.cos(turn) * from, Math.sin(turn) * from);
    context.lineTo(Math.cos(turn) * radius, Math.sin(turn) * radius);
    context.stroke();
  }
  // Four long points and four short, each with a light and a dark half.
  for (let i = 0; i < 8; i += 1) {
    const long = radius * (i % 2 ? 0.46 : 0.78);
    context.save();
    context.rotate((i * Math.PI) / 4);
    for (const side of [1, -1]) {
      context.beginPath();
      context.moveTo(0, -long);
      context.lineTo(side * radius * 0.11, -radius * 0.14);
      context.lineTo(0, 0);
      context.closePath();
      if (side > 0) context.fill();
      context.stroke();
    }
    context.restore();
  }
  context.font = `700 ${PIXELS * 0.034}px ${FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const [way, x, y] of [['north', 0, -1], ['east', 1, 0], ['south', 0, 1], ['west', -1, 0]] as const) context.fillText(compass[way], x * radius * 1.16, y * radius * 1.16);
  context.restore();
}

/** The printed chart: paper, depths, grid, and what stands along its edge for this kind of task. */
export function paintChart(context: Context, size: number, kind: Kind, compass: Readonly<Record<Way, string>>): void {
  const { x, y, cell } = scaleOf(size);
  const [low, high] = [PIXELS * EDGE, PIXELS * (1 - EDGE)];
  context.globalAlpha = 1;
  context.fillStyle = '#e8dfc6';
  context.fillRect(0, 0, PIXELS, PIXELS);
  context.imageSmoothingQuality = 'high';

  // The sea, with two shallows.
  context.save();
  context.beginPath();
  context.rect(low, low, high - low, high - low);
  context.clip();
  context.fillStyle = '#dfe3d3';
  context.fillRect(0, 0, PIXELS, PIXELS);
  const rng = createRng(`chart ${size}`);
  for (const [cx, cy, reach] of [[0.2, 0.82, 0.34], [0.86, 0.24, 0.3], [0.62, 0.66, 0.14]] as const) {
    const bends = Array.from({ length: 5 }, () => [rng.next() * 6.3, 0.05 + rng.next() * 0.1] as const);
    for (let ring = 0; ring < 4; ring += 1) {
      const radius = reach * PIXELS * (1 - ring * 0.21);
      context.beginPath();
      for (let i = 0; i <= 90; i += 1) {
        const turn = (i / 90) * Math.PI * 2;
        const r = radius * bends.reduce((sum, [phase, deep], n) => sum + deep * Math.sin(turn * (n + 1) + phase), 1);
        context.lineTo(cx * PIXELS + Math.cos(turn) * r, cy * PIXELS + Math.sin(turn) * r * 0.8);
      }
      context.fillStyle = 'rgb(122 178 190 / 17%)';
      context.fill();
      context.strokeStyle = 'rgb(56 104 124 / 45%)';
      context.lineWidth = 2;
      context.stroke();
    }
  }
  rose(context, compass, kind === 'steps');
  context.restore();

  // The grid. For `axes` the lines are what counts, so they are heavier.
  context.strokeStyle = INK;
  for (let i = 0; i <= size; i += 1) {
    context.globalAlpha = kind === 'axes' ? 0.85 : 0.62;
    context.lineWidth = kind === 'axes' ? 4 : 3;
    context.beginPath();
    context.moveTo(x(i), low);
    context.lineTo(x(i), high);
    context.moveTo(low, y(i));
    context.lineTo(high, y(i));
    context.stroke();
  }
  context.globalAlpha = 1;
  // The frame of a sea chart: black and white in turn.
  const bar = PIXELS * 0.007;
  for (let i = 0; i < size * 2; i += 1) {
    context.fillStyle = i % 2 ? '#f4eedd' : INK;
    const at = low + (i * cell) / 2;
    context.fillRect(at, low - bar, cell / 2, bar);
    context.fillRect(at, high, cell / 2, bar);
    context.fillRect(low - bar, at, bar, cell / 2);
    context.fillRect(high, at, bar, cell / 2);
  }
  context.fillStyle = INK;
  if (kind === 'axes') {
    // The two axes that are counted along.
    context.fillRect(low - 4, low, 9, high - low);
    context.fillRect(low, high - 5, high - low, 9);
  }

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const [left, below] = [low * 0.42, PIXELS - low * 0.42];
  const write = (words: string, atX: number, atY: number, colour = INK, big = 0.042) => {
    context.font = `700 ${PIXELS * big}px ${FONT}`;
    context.fillStyle = colour;
    context.fillText(words, atX, atY);
  };
  if (kind === 'grid') {
    for (let i = 0; i < size; i += 1) {
      write(letter(i), x(i + 0.5), below);
      write(String(i + 1), left, y(i + 0.5));
    }
  } else if (kind === 'axes') {
    for (let i = 1; i <= size; i += 1) {
      write(String(i), x(i), below);
      write(String(i), left, y(i));
    }
    write('0', left, below);
    write('x', x(size - 0.5), below, MAGENTA);
    write('y', left, y(size - 0.5), MAGENTA);
  } else if (kind === 'steps') {
    write(compass.north, PIXELS / 2, left, MAGENTA, 0.046);
    write(compass.south, PIXELS / 2, below, MAGENTA, 0.046);
    write(compass.west, left, PIXELS / 2, MAGENTA, 0.046);
    write(compass.east, PIXELS - left, PIXELS / 2, MAGENTA, 0.046);
  }

  // Years on a wheelhouse table: stains, folds, rubbed edges.
  context.drawImage(stains('paper', 14, 14, (v) => [96, 66, 24, v * 34]), 0, 0, PIXELS, PIXELS);
  context.drawImage(stains('grain', 256, 256, (v) => [70, 50, 20, v * 22]), 0, 0, PIXELS, PIXELS);
  for (const at of [0.335, 0.668]) {
    for (const across of [true, false]) {
      const from = at * PIXELS;
      const fold = across ? context.createLinearGradient(0, from - 9, 0, from + 9) : context.createLinearGradient(from - 9, 0, from + 9, 0);
      fold.addColorStop(0, 'rgb(255 250 235 / 0%)');
      fold.addColorStop(0.42, 'rgb(255 250 235 / 50%)');
      fold.addColorStop(0.55, 'rgb(70 50 24 / 30%)');
      fold.addColorStop(1, 'rgb(70 50 24 / 0%)');
      context.fillStyle = fold;
      if (across) context.fillRect(0, from - 9, PIXELS, 18);
      else context.fillRect(from - 9, 0, 18, PIXELS);
    }
  }
  const worn = context.createRadialGradient(PIXELS / 2, PIXELS / 2, PIXELS * 0.42, PIXELS / 2, PIXELS / 2, PIXELS * 0.74);
  worn.addColorStop(0, 'rgb(88 58 20 / 0%)');
  worn.addColorStop(1, 'rgb(88 58 20 / 38%)');
  context.fillStyle = worn;
  context.fillRect(0, 0, PIXELS, PIXELS);
}

export const blank = (): [HTMLCanvasElement, Context] => canvasOf(PIXELS);

/** A print from the sonar, pasted on the chart. */
export interface Print {
  /** As a place on the chart. */
  at: Spot;
  /** Null is empty sand. */
  wreck: Wreck | null;
}

const YELLOW = 'rgb(250 196 20 / 50%)';
const PENCIL = '#9c3a06';
const OWN = '#33556b';

function arrow(context: Context, [fromX, fromY]: readonly [number, number], [toX, toY]: readonly [number, number], own: boolean): void {
  const turn = Math.atan2(toY - fromY, toX - fromX);
  const wide = own ? 9 : 13;
  context.save();
  context.strokeStyle = context.fillStyle = own ? OWN : PENCIL;
  context.lineWidth = wide;
  context.lineCap = own ? 'butt' : 'round';
  context.setLineDash(own ? [20, 13] : []);
  context.beginPath();
  context.moveTo(fromX, fromY);
  context.lineTo(toX - Math.cos(turn) * wide * 2, toY - Math.sin(turn) * wide * 2);
  context.stroke();
  context.translate(toX, toY);
  context.rotate(turn);
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(-wide * 3.2, wide * 1.7);
  context.lineTo(-wide * 3.2, -wide * 1.7);
  context.fill();
  context.restore();
}

/** What lies on the chart: prints, and the help. `start` is where the boat was, when the way is counted from there. */
export function paintOver(context: Context, size: number, kind: Kind, marks: readonly Mark[], prints: readonly Print[], start: Spot | null): void {
  const { x, y, cell } = scaleOf(size);
  context.clearRect(0, 0, PIXELS, PIXELS);
  context.fillStyle = YELLOW;
  for (const mark of marks) {
    const [low, all] = [PIXELS * EDGE, PIXELS * INNER];
    const wide = kind === 'axes' ? cell * 0.4 : cell;
    if (mark.mark === 'column') context.fillRect(x(placeOf(kind, { x: mark.at, y: 0 }).x) - wide / 2, low, wide, all);
    if (mark.mark === 'row') context.fillRect(low, y(placeOf(kind, { x: 0, y: mark.at }).y) - wide / 2, all, wide);
    if (mark.mark === 'square') context.fillRect(x(mark.at.x) + 3, y(mark.at.y + 1) + 3, cell - 6, cell - 6);
  }
  for (const { at, wreck } of prints) {
    // Empty sand is small where lines cross, so that the numbers along the edge are seen.
    const print = cell * (kind !== 'axes' ? 0.78 : wreck ? 0.72 : 0.44);
    const half = print / 2;
    // What is found at the edge is pasted inside it, for the same reason.
    const inside = (v: number): number => (wreck ? Math.max(half / cell, Math.min(size - half / cell, v)) : v);
    context.save();
    context.translate(x(inside(at.x)), y(inside(at.y)));
    // Nobody pastes them quite straight.
    context.rotate(Math.sin(at.x * 7 + at.y * 3) * 0.06);
    context.shadowColor = 'rgb(40 24 6 / 55%)';
    context.shadowBlur = 9;
    context.shadowOffsetY = 4;
    context.fillStyle = '#efe6cf';
    context.fillRect(-half, -half, print, print);
    context.shadowColor = 'transparent';
    const rim = print * 0.06;
    const from = sonarPicture(wreck);
    const side = HIGH * 0.94;
    context.drawImage(from, MIDDLE[0] - side * 0.42, (HIGH - side) / 2, side, side, -half + rim, -half + rim, print - 2 * rim, print - 2 * rim);
    context.restore();
  }
  if (start) {
    context.strokeStyle = PENCIL;
    context.lineWidth = 6;
    context.beginPath();
    context.arc(x(start.x), y(start.y), cell * 0.42, 0, Math.PI * 2);
    context.stroke();
  }
  for (const mark of marks) if (mark.mark === 'way') arrow(context, [x(mark.from.x), y(mark.from.y)], [x(mark.to.x), y(mark.to.y)], mark.own === true);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const mark of marks) {
    if (mark.mark !== 'count') continue;
    // At the corner of a print, so that both are seen.
    const beside = prints.some(({ at }) => same(at, mark.at)) ? cell * 0.34 : 0;
    const [atX, atY] = [x(mark.at.x) - beside, y(mark.at.y) - beside];
    context.beginPath();
    context.arc(atX, atY, Math.min(38, cell * 0.3), 0, Math.PI * 2);
    context.fillStyle = PENCIL;
    context.fill();
    context.font = `700 ${Math.min(50, cell * 0.4)}px ${FONT}`;
    context.fillStyle = '#fff6e2';
    context.fillText(String(mark.count), atX, atY + 2);
  }
}

/** The pictures of the sonar: a little more than twice as wide as they are high. */
const WIDTH = 690;
const HIGH = 300;
export const SONAR_SHAPE = WIDTH / HIGH;
/** Where the wreck lies in it. */
const MIDDLE = [WIDTH * 0.56, HIGH * 0.5] as const;
/** The bottom straight below the sonar: a dark stripe with a bright edge. */
const BELOW = WIDTH * 0.17;

/** Each wreck as its echo: bright where it is hard. About 200 × 200 around 0, 0. */
const ECHOES: Readonly<Record<Wreck, (context: Context, grey: (v: number) => string) => void>> = {
  boat(c, grey) {
    c.rotate(-0.5);
    c.fillStyle = grey(0.72);
    c.beginPath();
    c.moveTo(-104, -26);
    c.quadraticCurveTo(-112, 0, -104, 26);
    c.quadraticCurveTo(20, 44, 118, 0);
    c.quadraticCurveTo(20, -44, -104, -26);
    c.fill();
    c.fillStyle = grey(0.42);
    c.beginPath();
    c.moveTo(-94, -19);
    c.lineTo(-94, 19);
    c.quadraticCurveTo(20, 33, 98, 0);
    c.quadraticCurveTo(20, -33, -94, -19);
    c.fill();
    c.fillStyle = grey(0.95);
    c.fillRect(-72, -19, 46, 38);
    c.fillStyle = grey(0.55);
    c.fillRect(-60, -11, 22, 22);
    c.fillStyle = grey(0.85);
    for (const x of [-10, 12, 34, 54]) c.fillRect(x, -26 + Math.abs(x) * 0.16, 5, 52 - Math.abs(x) * 0.32);
    c.fillRect(-26, -3, 118, 6);
  },
  anchor(c, grey) {
    c.rotate(0.35);
    c.strokeStyle = c.fillStyle = grey(0.95);
    c.lineWidth = 15;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, -84, 15, 0, Math.PI * 2);
    c.moveTo(0, -66);
    c.lineTo(0, 78);
    c.moveTo(-46, -46);
    c.lineTo(46, -46);
    c.stroke();
    c.beginPath();
    c.arc(0, 4, 78, 0.35, Math.PI - 0.35);
    c.stroke();
    for (const side of [1, -1]) {
      c.beginPath();
      c.moveTo(side * 92, 2);
      c.lineTo(side * 48, 26);
      c.lineTo(side * 84, 54);
      c.fill();
    }
  },
  plane(c, grey) {
    c.rotate(0.4);
    c.fillStyle = grey(0.82);
    c.beginPath();
    c.ellipse(0, 0, 15, 100, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(-112, -24);
    c.quadraticCurveTo(0, -52, 112, -24);
    c.lineTo(108, -2);
    c.quadraticCurveTo(0, 8, -108, -2);
    c.fill();
    c.beginPath();
    c.moveTo(-42, 76);
    c.quadraticCurveTo(0, 62, 42, 76);
    c.lineTo(38, 92);
    c.lineTo(-38, 92);
    c.fill();
    c.fillStyle = grey(1);
    for (const x of [-46, 46]) c.fillRect(x - 8, -62, 16, 44);
    c.fillRect(-4, 58, 8, 44);
    c.fillStyle = grey(0.35);
    c.fillRect(-7, -56, 14, 26);
  },
  cannon(c, grey) {
    c.rotate(-0.35);
    c.fillStyle = grey(0.55);
    c.fillRect(-88, -30, 104, 60);
    c.fillStyle = grey(0.95);
    c.beginPath();
    c.moveTo(-92, -22);
    c.lineTo(104, -12);
    c.lineTo(104, 12);
    c.lineTo(-92, 22);
    c.fill();
    c.beginPath();
    c.arc(-104, 0, 11, 0, Math.PI * 2);
    c.fill();
    c.fillRect(100, -18, 14, 36);
    c.fillRect(-92, -26, 12, 52);
    c.fillRect(-16, -23, 9, 46);
    c.fillStyle = grey(0.85);
    for (const x of [-74, -10]) for (const y of [-38, 38]) {
      c.beginPath();
      c.ellipse(x, y, 20, 8, 0, 0, Math.PI * 2);
      c.fill();
    }
  },
  containers(c, grey) {
    for (const [x, y, turn] of [[-44, 34, 0.3], [34, -40, -0.55]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      c.fillStyle = grey(0.88);
      c.fillRect(-72, -28, 144, 56);
      c.fillStyle = grey(0.5);
      for (let i = -64; i < 68; i += 12) c.fillRect(i, -22, 5, 44);
      c.fillStyle = grey(1);
      for (const cx of [-72, 64]) for (const cy of [-28, 20]) c.fillRect(cx, cy, 8, 8);
      c.restore();
    }
  },
  // It lies on its side.
  car(c, grey) {
    c.rotate(-0.25);
    c.fillStyle = grey(0.85);
    c.beginPath();
    c.moveTo(-104, 24);
    c.lineTo(-102, -8);
    c.lineTo(-64, -16);
    c.lineTo(-36, -50);
    c.lineTo(30, -50);
    c.lineTo(62, -14);
    c.lineTo(102, -4);
    c.lineTo(106, 24);
    c.fill();
    c.fillStyle = grey(0.28);
    c.beginPath();
    c.moveTo(-50, -16);
    c.lineTo(-30, -41);
    c.lineTo(-6, -41);
    c.lineTo(-6, -16);
    c.moveTo(4, -16);
    c.lineTo(4, -41);
    c.lineTo(26, -41);
    c.lineTo(46, -16);
    c.fill();
    for (const x of [-62, 62]) {
      c.fillStyle = grey(0.5);
      c.beginPath();
      c.arc(x, 24, 25, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = grey(1);
      c.beginPath();
      c.arc(x, 24, 11, 0, Math.PI * 2);
      c.fill();
    }
  },
};

/** From no echo to a strong one: nearly black, brown, amber, and almost white. */
const HEAT = [[8, 4, 2], [74, 34, 8], [150, 82, 20], [226, 150, 52], [255, 236, 190]] as const;

const pictures = new Map<Wreck | null, HTMLCanvasElement>();
/** What a side-scan sonar sees: sand with ripples, and the wreck with its long shadow. Each is made once. */
export function sonarPicture(wreck: Wreck | null): HTMLCanvasElement {
  const made = pictures.get(wreck);
  if (made) return made;
  const [canvas, context] = canvasOf(WIDTH, HIGH);

  const [, echo] = canvasOf(WIDTH, HIGH);
  if (wreck) {
    const draw = (x: number, grey: (v: number) => string) => {
      echo.save();
      echo.translate(MIDDLE[0] + x, MIDDLE[1]);
      echo.scale(1.16, 1.16);
      ECHOES[wreck](echo, grey);
      echo.restore();
    };
    // Where the wreck is in the way, no echo comes back.
    for (let x = 62; x > 0; x -= 3) draw(x, () => '#000000');
    draw(0, (v) => `rgb(${Math.round(v * 255)} 0 0)`);
  }
  const seen = echo.getImageData(0, 0, WIDTH, HIGH).data;

  const [, soft] = canvasOf(WIDTH, HIGH);
  const grey = (v: number): [number, number, number, number] => [v * 255, v * 255, v * 255, 255];
  soft.imageSmoothingQuality = 'high';
  soft.drawImage(stains('broad', 12, 6, grey), 0, 0, WIDTH, HIGH);
  soft.globalAlpha = 0.5;
  soft.drawImage(stains('fine', 64, 26, grey), 0, 0, WIDTH, HIGH);
  const ground = soft.getImageData(0, 0, WIDTH, HIGH).data;

  const rng = createRng(`sonar ${wreck}`);
  const pixels = context.createImageData(WIDTH, HIGH);
  for (let y = 0; y < HIGH; y += 1) {
    // Each line is one ping, a little stronger or weaker than the one before.
    const gain = 0.94 + 0.12 * rng.next();
    const edge = 11 + 3 * Math.sin(y * 0.05) + 1.5 * Math.sin(y * 0.21);
    for (let x = 0; x < WIDTH; x += 1) {
      const i = (y * WIDTH + x) * 4;
      const out = Math.abs(x - BELOW);
      const speckle = 0.72 + 0.56 * rng.next();
      let v: number;
      if (out < edge) v = 0.03 + (out < 1.5 ? 0.6 : 0);
      else {
        const broad = ground[i]! / 255;
        const ripples = 0.06 * Math.sin(y * 0.42 + x * 0.1 + broad * 16);
        v = 0.3 + 0.24 * (broad - 0.5) + ripples + 0.34 * Math.exp(-(out - edge) / 22) - 0.1 * (out / WIDTH);
        const covered = seen[i + 3]! / 255;
        const hard = seen[i]! / 255;
        // A wreck is rough too: some of it answers weakly.
        if (covered > 0) v += ((hard < 0.1 ? 0.03 : hard * (0.5 + 0.5 * broad)) - v) * covered;
      }
      v = Math.max(0, Math.min(0.999, v * gain * speckle)) * (HEAT.length - 1);
      const at = Math.floor(v);
      const [from, to] = [HEAT[at]!, HEAT[at + 1]!];
      for (let k = 0; k < 3; k += 1) pixels.data[i + k] = from[k]! + (to[k]! - from[k]!) * (v - at);
      pixels.data[i + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  pictures.set(wreck, canvas);
  return canvas;
}
