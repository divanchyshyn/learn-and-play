import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { createRng } from '../maths';

/** Made once, when the first scene opens, and kept. Nothing is downloaded. */

/** Smooth noise that repeats without a seam, from broad to fine, between 0 and 1. */
export function tilingNoise(size: number, cells: number, octaves: number, seed: string, ridged = false): Float32Array {
  const out = new Float32Array(size * size);
  const { next } = createRng(seed);
  for (let octave = 0, weight = 1; octave < octaves; octave += 1, weight *= 0.5) {
    const grid = cells << octave;
    if (grid > size) break;
    const lattice = Float32Array.from({ length: grid * grid }, next);
    const column = Array.from({ length: size }, (_, x) => {
      const g = (x / size) * grid;
      const a = Math.floor(g);
      const f = g - a;
      return { a, b: (a + 1) % grid, s: f * f * (3 - 2 * f) };
    });
    for (let y = 0; y < size; y += 1) {
      const row = column[y]!;
      const [up, down] = [row.a * grid, row.b * grid];
      for (let x = 0; x < size; x += 1) {
        const { a, b, s } = column[x]!;
        const top = lattice[up + a]! * (1 - s) + lattice[up + b]! * s;
        const bottom = lattice[down + a]! * (1 - s) + lattice[down + b]! * s;
        const value = top * (1 - row.s) + bottom * row.s;
        out[y * size + x]! += weight * (ridged ? 1 - Math.abs(value * 2 - 1) : value);
      }
    }
  }
  let [min, max] = [Infinity, -Infinity];
  for (let i = 0; i < out.length; i += 1) {
    const v = out[i]!;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  for (let i = 0; i < out.length; i += 1) out[i] = (out[i]! - min) / (max - min);
  return out;
}

function tiling(data: Uint8Array<ArrayBuffer>, size: number): DataTexture {
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

let noise: DataTexture | null = null;
/** Four unrelated noises, one per channel: broad, ridged, fine and very broad. */
export function noiseTexture(size = 256): DataTexture {
  if (noise) return noise;
  const layers = [tilingNoise(size, 4, 6, 'broad'), tilingNoise(size, 6, 5, 'ridged', true), tilingNoise(size, 32, 3, 'fine'), tilingNoise(size, 3, 4, 'cloud')];
  const data = new Uint8Array(size * size * 4);
  layers.forEach((layer, channel) => layer.forEach((v, i) => { data[i * 4 + channel] = v * 255; }));
  noise = tiling(data, size);
  return noise;
}

/** The slope of a height that repeats: x and z of its normal in red and green, and the height itself, times `tall`, in blue. */
function slopes(height: Float32Array, size: number, steep: number, tall: number): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const at = (dx: number, dy: number) => height[((y + dy + size) % size) * size + ((x + dx + size) % size)]!;
      const i = (y * size + x) * 4;
      data[i] = 127.5 + Math.max(-1, Math.min(1, (at(-1, 0) - at(1, 0)) * steep)) * 127;
      data[i + 1] = 127.5 + Math.max(-1, Math.min(1, (at(0, -1) - at(0, 1)) * steep)) * 127;
      data[i + 2] = at(0, 0) * tall;
      data[i + 3] = 255;
    }
  }
  return data;
}

let ripples: DataTexture | null = null;
/** The slope of small waves: x and z of the surface normal in red and green. */
export function rippleTexture(size = 256): DataTexture {
  if (ripples) return ripples;
  const round = tilingNoise(size, 6, 4, 'ripples');
  const sharp = tilingNoise(size, 10, 3, 'crests', true);
  const height = round.map((v, i) => v + sharp[i]! * 0.35);
  const data = slopes(height, size, 7, 200);
  ripples = tiling(data, size);
  return ripples;
}

let crags: DataTexture | null = null;
/** Gullies and ledges in a mountainside, in the same way as `rippleTexture`. */
export function cragTexture(size = 256): DataTexture {
  crags ??= tiling(slopes(tilingNoise(size, 6, 5, 'crags', true), size, 6, 255), size);
  return crags;
}

let glow: DataTexture | null = null;
/** A lamp seen from afar: a hard little core in a soft ring. */
export function glowTexture(size = 64): DataTexture {
  if (glow) return glow;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    const away = Math.min(1, Math.hypot((i % size) - size / 2 + 0.5, Math.floor(i / size) - size / 2 + 0.5) / (size / 2));
    const light = Math.min(1, Math.exp(-((away / 0.13) ** 2)) + 0.22 * (1 - away) ** 3);
    data.set([255, 255, 255, light * 255], i * 4);
  }
  glow = tiling(data, size);
  return glow;
}
