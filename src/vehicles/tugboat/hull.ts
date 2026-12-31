import { BufferAttribute, CanvasTexture, Color, LinearMipmapLinearFilter, SRGBColorSpace, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../maths';
import { paint } from '../../three/look';
import { cable, skin } from '../../three/shapes';
import type { Point } from '../../three/shapes';

/**
 * An 18 m harbour tug. x runs from the stern (-9) to the stem (9), y up from the
 * keel, z to starboard. `s` is 0 at the stern and 1 at the stem, `h` is 0 at the
 * keel and 1 at the deck edge.
 */
export const BEAM = 6.8;
export const WATERLINE = 2.05;
export const BULWARK = 0.85;

const clamp = (v: number, low = 0, high = 1): number => Math.min(high, Math.max(low, v));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The sheer: the deck rises towards the bow, and a little towards the stern. */
export const deckHeight = (x: number): number => 2.85 + 1.25 * clamp(x / 9) ** 2.1 + 0.22 * clamp(-x / 9) ** 2;

/** The bottom sweeps up aft, to give the propeller room. */
const keelHeight = (s: number): number => 1.85 * (1 - ease(0.02, 0.34, s)) + 0.35 * clamp((s - 0.86) / 0.14) ** 2;

/** Half the width at the deck: a broad stern and a full, round bow. */
const deckHalf = (s: number): number =>
  (BEAM / 2) * mix(0.8, 1, ease(0, 0.32, s)) * (1 - clamp((s - 0.56) / 0.44) ** 2.5) ** (1 / 1.9);

/** Half the width near the keel: fine at both ends, for a clean flow. */
const lowHalf = (s: number): number => (BEAM / 2) * mix(0.5, 1, ease(0, 0.42, s)) * (1 - clamp((s - 0.45) / 0.55) ** 1.75);

const stem = (h: number): number => 6.7 + 2.3 * h ** 0.75;
const transom = (h: number): number => -8.45 - 0.55 * h;

/** A point on the starboard side of the shell. Above h = 1 it is the bulwark. */
export function shell(s: number, h: number, out = new Vector3(), inset = 0): Vector3 {
  const low = clamp(h);
  const roundness = mix(3.6, 1.7, ease(0.55, 1, s));
  const bilge = (1 - (1 - low) ** (roundness * 1.35)) ** (1 / roundness);
  // The flare: the bow opens outwards all the way to the deck.
  const width = mix(lowHalf(s), deckHalf(s), low ** mix(1, 1.5, ease(0.6, 0.95, s)));
  const above = Math.max(0, h - 1);
  const half = Math.max(0, width * bilge * (1 + above * 0.1 * ease(0.6, 1, s)) - inset);
  const nominal = mix(-9, 9, s);
  const x = mix(transom(low), stem(low) + above * 0.35 - inset * ease(0.9, 1, s), s) + 0.9 * (half / (BEAM / 2)) ** 4 * (1 - s) ** 6 + inset * (1 - s) ** 12;
  const y = mix(keelHeight(s), deckHeight(nominal), low) + above * bulwarkHeight(s);
  return out.set(x, y, half);
}

const bulwarkHeight = (s: number): number => BULWARK * mix(0.72, 1.12, ease(0.3, 0.62, s));

/** More steps where the shape turns quickly: at the bow. */
const along = (u: number): number => 1 - (1 - u) ** 1.55;
/** More steps around the bilge. */
const girth = (v: number): number => 1 - Math.cos((v * Math.PI) / 2) ** 1.15;

/** The picture for the hull: both sides above each other, and the stern below. */
const SHEET = { metres: 19, high: 5.4, rows: 3 } as const;
const across = (x: number): number => (x + 9.5) / SHEET.metres;
const upwards = (y: number, row: number): number => 1 - (row + 1 - (y + 0.1) / SHEET.high) / SHEET.rows;

function mapped(geometry: BufferGeometry, uv: (x: number, y: number, z: number) => [number, number]): BufferGeometry {
  const at = geometry.getAttribute('position');
  const uvs = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) uvs.set(uv(at.getX(i), at.getY(i), at.getZ(i)), i * 2);
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  return geometry;
}

/** The steel shell: both sides, bulwark and stern, in one piece for `hullPaint`. */
export function hullShell(): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  for (const side of [1, -1] as const) {
    const sideways = (from: number, to: number, steps: number, inset = 0) => skin((u, v, out) => {
      const h = from === 0 ? girth(v) : mix(from, to, v);
      shell(along(side === 1 ? u : 1 - u), h, out, inset);
      out.z *= side;
    }, 88, steps);
    const uv = (x: number, y: number): [number, number] => [side === 1 ? across(x) : 1 - across(x), upwards(y, side === 1 ? 0 : 1)];
    pieces.push(mapped(sideways(0, 1, 26), uv), mapped(sideways(1, 2, 2), uv));
  }
  const stern = skin((u, v, out) => {
    const h = v * 2;
    shell(0, h <= 1 ? girth(h) : h, out);
    const half = out.z;
    const c = 1 - u * 2;
    const flat = out.x - 0.9 * (half / (BEAM / 2)) ** 4;
    out.set(flat + 0.9 * (Math.abs(c * half) / (BEAM / 2)) ** 4, out.y, -c * half);
  }, 20, 24);
  pieces.push(mapped(stern, (_, y, z) => [0.5 + z / SHEET.metres, upwards(y, 2)]));
  return mergeGeometries(pieces);
}

/** The inside of the bulwark, seen from the deck. */
export function bulwarkInside(): BufferGeometry {
  const sides = ([1, -1] as const).map((side) => skin((u, v, out) => {
    shell(along(side === 1 ? 1 - u : u), 1 + v, out, 0.1);
    out.z *= side;
  }, 72, 1));
  const stern = skin((u, v, out) => {
    shell(0, 1 + v, out, 0.1);
    const c = 1 - u * 2;
    const half = out.z;
    out.set(out.x + 0.1 - 0.9 * (half / (BEAM / 2)) ** 4 + 0.9 * (Math.abs(c * half) / (BEAM / 2)) ** 4, out.y, c * half);
  }, 16, 1);
  return mergeGeometries([...sides, stern]);
}

/** The deck, without the plates over an opening. */
export function deck(opening: { x0: number; x1: number; half: number }): BufferGeometry {
  const plates = skin((u, v, out) => {
    shell(along(u), 1, out, 0.02);
    const c = 1 - v * 2;
    const half = out.z;
    const bulge = 0.9 * (half / (BEAM / 2)) ** 4 * (1 - along(u)) ** 6;
    // Slightly higher in the middle, so that water runs off.
    out.set(out.x - bulge * (1 - Math.abs(c) ** 4), out.y + 0.1 * (1 - c * c), c * half);
  }, 60, 16);
  const at = plates.getAttribute('position');
  const index = [...plates.index!.array];
  const kept: number[] = [];
  for (let i = 0; i < index.length; i += 6) {
    // Two triangles are one plate.
    const corners = index.slice(i, i + 6);
    const x = corners.reduce((sum, k) => sum + at.getX(k), 0) / 6;
    const z = corners.reduce((sum, k) => sum + at.getZ(k), 0) / 6;
    if (x < opening.x0 || x > opening.x1 || Math.abs(z) > opening.half) kept.push(...corners);
  }
  plates.setIndex(kept);
  return plates;
}

/** Follows the shell at one height, all the way round from stern to stern. */
export function follow(h: number, away: number, from = 0, steps = 34): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const at = shell(along(mix(from, 1, i / steps)), h, new Vector3(), -away * (i === steps ? 0 : 1));
    points.push([at.x + (i === steps ? away : 0), at.y, i === steps ? 0 : at.z]);
  }
  return [...points, ...points.slice(0, -1).reverse().map(([x, y, z]): Point => [x, y, -z])];
}

export const strip = (h: number, away: number, radius: number, from = 0): BufferGeometry => cable(follow(h, away, from), radius, 150, 8);

/** Paint, weld seams, draught marks, name and wear, drawn once. `pixels` is how wide the picture is: at 2048 it takes 24 MB of the graphics memory. */
export function hullPaint(name: string, port: string, painted: string, pixels: number): { colour: CanvasTexture; relief: CanvasTexture; draw: () => void } {
  const sheet = (width: number): CanvasRenderingContext2D => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round((width / SHEET.metres) * SHEET.high * SHEET.rows);
    const context = canvas.getContext('2d')!;
    context.scale(canvas.width / SHEET.metres, canvas.width / SHEET.metres);
    return context;
  };
  // White letters and a white line, and black ones on light paint.
  const { r, g, b } = new Color(painted);
  const letters = 0.21 * r + 0.72 * g + 0.07 * b > 0.25 ? paint.black : '#e4e4da';
  const colour = sheet(pixels);
  const relief = sheet(pixels / 2);
  const drawAll = (): void => {
    const { next } = createRng('hull');
    relief.fillStyle = '#808080';
    relief.fillRect(0, 0, SHEET.metres, SHEET.high * SHEET.rows);

    // In metres. y is measured down from the top of a row.
    const down = (y: number): number => SHEET.high - 0.1 - y;
    for (let row = 0; row < SHEET.rows; row += 1) {
      for (const context of [colour, relief]) {
        context.save();
        context.beginPath();
        context.rect(0, row * SHEET.high, SHEET.metres, SHEET.high);
        context.clip();
        context.translate(0, row * SHEET.high);
      }
      colour.fillStyle = painted;
      colour.fillRect(0, 0, SHEET.metres, SHEET.high);
      colour.fillStyle = '#7e2a1c';
      colour.fillRect(0, down(WATERLINE), SHEET.metres, SHEET.high);
      colour.fillStyle = letters;
      colour.fillRect(0, down(WATERLINE + 0.16), SHEET.metres, 0.16);

      // Large, faint differences: old and new coats.
      for (let i = 0; i < 70; i += 1) {
        const [x, y, r] = [next() * 19, next() * 5.4, 0.4 + next() * 1.6];
        const patch = colour.createRadialGradient(x, y, 0, x, y, r);
        const light = next() < 0.5;
        patch.addColorStop(0, light ? 'rgba(190,200,205,0.07)' : 'rgba(0,0,0,0.12)');
        patch.addColorStop(1, 'rgba(0,0,0,0)');
        colour.fillStyle = patch;
        colour.fillRect(x - r, y - r, r * 2, r * 2);
      }

      // Plates and their welds: the plate between the frames sinks in a little.
      const seams = [0.75, 1.5, 2.55, 3.3];
      for (let x = 0; x < 19; x += 0.6) {
        const dish = relief.createLinearGradient(x, 0, x + 0.6, 0);
        dish.addColorStop(0, 'rgba(255,255,255,0.13)');
        dish.addColorStop(0.5, 'rgba(0,0,0,0.13)');
        dish.addColorStop(1, 'rgba(255,255,255,0.13)');
        relief.fillStyle = dish;
        relief.fillRect(x, 0, 0.6, SHEET.high);
      }
      const line = (context: CanvasRenderingContext2D, style: string, width: number, points: [number, number][]) => {
        context.strokeStyle = style;
        context.lineWidth = width;
        context.beginPath();
        points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
        context.stroke();
      };
      for (const [context, style] of [[colour, 'rgba(0,0,0,0.2)'], [relief, '#c8c8c8']] as const) {
        seams.forEach((y) => line(context, style, 0.022, [[0, down(y)], [19, down(y)]]));
        for (let x = 1.2; x < 19; x += 2.4) {
          seams.forEach((y, i) => line(context, style, 0.022, [[x + (i % 2) * 1.2, down(y)], [x + (i % 2) * 1.2, down(seams[i + 1] ?? 5.4)]]));
        }
      }

      // Weed and scale just below the waterline.
      for (let i = 0; i < 420; i += 1) {
        const [x, y] = [next() * 19, WATERLINE - next() ** 2 * 1.6];
        colour.fillStyle = `rgba(${next() < 0.4 ? '52,58,38' : '30,16,12'},${0.05 + next() * 0.16})`;
        colour.beginPath();
        colour.ellipse(x, down(y), 0.05 + next() * 0.3, 0.03 + next() * 0.09, 0, 0, 7);
        colour.fill();
      }
      // Runs of rust and salt from the deck edge and the openings.
      for (let i = 0; i < 90; i += 1) {
        const [x, from, long] = [next() * 19, 2.6 + next() * 1.7, 0.3 + next() * 1.3];
        const run = colour.createLinearGradient(0, down(from), 0, down(from - long));
        const tint = next() < 0.35 ? '118,58,24' : next() < 0.5 ? '205,212,212' : '8,14,18';
        run.addColorStop(0, `rgba(${tint},${0.1 + next() * 0.22})`);
        run.addColorStop(1, `rgba(${tint},0)`);
        colour.fillStyle = run;
        colour.fillRect(x, down(from), 0.02 + next() * 0.07, long);
      }

      if (row < 2) {
        const bow = (metres: number): number => (row === 0 ? 9.5 + metres : 9.5 - metres);
        // Freeing ports, so that a wave runs off the deck.
        for (const x of [-6.6, -4.8, -3, 0.6, 2.4]) {
          const top = deckHeight(x) + 0.1;
          for (const [context, style] of [[colour, '#07090a'], [relief, '#202020']] as const) {
            context.fillStyle = style;
            context.beginPath();
            context.roundRect(bow(x) - 0.38, down(top + 0.2), 0.76, 0.2, 0.08);
            context.fill();
          }
        }
        colour.fillStyle = letters;
        colour.textBaseline = 'alphabetic';
        colour.textAlign = 'center';
        colour.font = "600 0.62px 'Lexend Variable', Arial, sans-serif";
        colour.save();
        colour.translate(bow(4.1), down(3.42));
        colour.rotate(row === 0 ? -0.1 : 0.1);
        colour.letterSpacing = '0.06px';
        colour.fillText(name, 0, 0);
        colour.restore();
        // Draught marks.
        colour.font = "600 0.17px 'Lexend Variable', Arial, sans-serif";
        for (let i = 0; i < 8; i += 1) {
          colour.fillText(String(12 + i * 2), bow(6.35 + i * 0.05), down(0.75 + i * 0.26));
          if (i > 2) colour.fillText(String(12 + i * 2), bow(-7.6), down(0.75 + i * 0.26));
        }
        // Load line.
        colour.strokeStyle = letters;
        colour.lineWidth = 0.03;
        colour.beginPath();
        colour.arc(bow(0), down(2.45), 0.15, 0, 7);
        colour.moveTo(bow(0) - 0.24, down(2.45));
        colour.lineTo(bow(0) + 0.24, down(2.45));
        colour.stroke();
      } else {
        colour.fillStyle = letters;
        colour.textAlign = 'center';
        colour.font = "600 0.46px 'Lexend Variable', Arial, sans-serif";
        colour.fillText(name, 9.5, down(3.2));
        colour.font = "500 0.28px 'Lexend Variable', Arial, sans-serif";
        colour.fillText(port, 9.5, down(2.72));
      }
      colour.restore();
      relief.restore();
    }
  };
  drawAll();
  const texture = (context: CanvasRenderingContext2D): CanvasTexture => {
    const made = new CanvasTexture(context.canvas);
    made.anisotropy = 8;
    made.minFilter = LinearMipmapLinearFilter;
    return made;
  };
  const result = { colour: texture(colour), relief: texture(relief) };
  result.colour.colorSpace = SRGBColorSpace;
  return {
    ...result,
    draw() {
      drawAll();
      result.colour.needsUpdate = result.relief.needsUpdate = true;
    },
  };
}
