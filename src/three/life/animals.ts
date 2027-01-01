import type { BufferGeometry } from 'three';
import { rod, skin, turned } from '../shapes';
import { finish, Solid } from '../solid';
import { blotches, breast, build, mix, sail, step } from './fish';
import type { Species } from './fish';

/** Those that only pass by. All are one metre long with the nose at +x, except the jellyfish, which is as large as it is. */

const herring: Species = {
  body: [[-0.4, 0.006, 0.02, 0.02], [-0.1, 0.034, 0.075, 0.085], [0.12, 0.044, 0.09, 0.105], [0.36, 0.034, 0.05, 0.065], [0.5, 0.002, -0.005, 0.01]],
  paint: (_, high) => mix(mix('#f1f6f6', '#c3d2d8', step(-0.4, 0.2, high)), '#2f5a6d', step(0.35, 0.7, high)),
  fins: [
    sail([0.05, -0.06], [0.09, 0.08], [-0.05, 0.14], '#6f8790'),
    ...[1, -1].map((side) => sail([-0.38, -0.43], [side * 0.02, 0], [-0.5, side * 0.11], '#6f8790')),
  ],
  eye: { at: [0.42, 0.01, 0.022], radius: 0.016, ring: '#dfe6e6' },
};

const seal: Species = {
  body: [
    [-0.42, 0.02, 0.022, 0.022], [-0.3, 0.06, 0.062, 0.06], [-0.05, 0.122, 0.126, 0.124], [0.12, 0.124, 0.122, 0.13],
    [0.26, 0.084, 0.084, 0.09], [0.34, 0.07, 0.078, 0.066], [0.42, 0.062, 0.066, 0.05], [0.475, 0.034, 0.024, 0.034], [0.5, 0.006, -0.006, 0.016],
  ],
  paint: (x, high) => mix(mix('#cfcabd', '#7f7d74', step(-0.5, 0.5, high)), '#33342f', step(0.56, 0.72, blotches(x * 34, high * 6)) * step(-0.5, 0.1, high) * 0.8),
  fins: [
    { ...breast(0.2, -0.06, 0.09, 0.13, '#5d5b52') },
    { lead: [[-0.38, 0.01, 0.012], [-0.44, 0.02, 0.05], [-0.52, 0.02, 0.07]], trail: [[-0.42, -0.01, 0], [-0.47, 0, 0.02], [-0.52, 0.02, 0.07]], pair: true, colour: '#5d5b52' },
  ],
  eye: { at: [0.435, 0.03, 0.046], radius: 0.012, ring: '#17150f' },
};

/** A humpback whale: long white arms, a pale throat with grooves, and wide flukes. */
const whale: Species = {
  body: [
    [-0.45, 0.008, 0.012, 0.012], [-0.38, 0.02, 0.034, 0.034], [-0.22, 0.05, 0.062, 0.062], [-0.02, 0.098, 0.1, 0.105],
    [0.14, 0.112, 0.108, 0.13], [0.28, 0.1, 0.092, 0.128], [0.4, 0.075, 0.052, 0.098], [0.47, 0.045, 0.016, 0.055], [0.5, 0.008, -0.008, 0.02],
  ],
  paint: (x, high) => {
    const groove = 0.5 + 0.5 * Math.sin(high * 46);
    const throat = step(-0.02, 0.1, x) * (1 - step(-0.42, -0.22, high));
    const plain = mix('#2b3942', '#43545c', blotches(x * 24, high * 5) * 0.8);
    const pale = mix(plain, mix('#c6cdc9', '#6b787b', groove * 0.75), throat);
    // Barnacles on the chin and the head.
    return mix(pale, '#d8d6c6', step(0.72, 0.84, blotches(x * 70, high * 16)) * step(0.32, 0.42, x) * 0.8);
  },
  fins: [
    sail([-0.1, -0.2], [0.078, 0.06], [-0.2, 0.105], '#26333b'),
    { lead: [[0.24, -0.05, 0.09], [0.17, -0.085, 0.24], [0.02, -0.13, 0.36]], trail: [[0.15, -0.06, 0.09], [0.08, -0.09, 0.22], [0.02, -0.13, 0.36]], pair: true, colour: '#b9c3c2' },
    { lead: [[-0.4, 0, 0.005], [-0.44, 0.006, 0.09], [-0.53, 0.01, 0.17]], trail: [[-0.49, 0, 0], [-0.5, 0.004, 0.07], [-0.53, 0.01, 0.17]], pair: true, colour: '#2c3a42' },
  ],
  eye: { at: [0.33, -0.03, 0.09], radius: 0.007, ring: '#1b2226' },
};

const made = new Map<string, BufferGeometry>();
const once = (name: string, make: () => BufferGeometry): BufferGeometry => {
  const geometry = made.get(name) ?? make();
  made.set(name, geometry);
  return geometry;
};
export const herringShape = (): BufferGeometry => once('herring', () => build(herring, 10, 8));
export const sealShape = (): BufferGeometry => once('seal', () => build(seal, 48, 22));
export const whaleShape = (): BufferGeometry => once('whale', () => build(whale, 64, 40));

/** A lion's mane: a bell with a scalloped edge, frilled arms in the middle and long threads. */
export const jellyfishShape = (): BufferGeometry => once('jellyfish', () => {
  const solid = new Solid();
  const [bell, arms] = [finish.painted('#d9773a', 0), finish.painted('#f0b98a', 0)];
  solid.add(skin((u, v, out) => {
    const angle = v * Math.PI * 2;
    const edge = step(0.72, 1, u);
    const r = 0.3 * Math.sin(Math.min(1, u * 0.86) * Math.PI * 0.56) * (1 + 0.05 * edge * Math.cos(angle * 16));
    out.set(Math.cos(angle) * r, 0.17 * Math.cos(u * Math.PI * 0.56) - 0.05 * edge * (1 + 0.6 * Math.cos(angle * 16)), -Math.sin(angle) * r);
  }, 14, 64), bell);
  for (let i = 0; i < 6; i += 1) {
    const turn = (i / 6) * Math.PI * 2;
    solid.add(skin((u, v, out) => {
      const r = 0.05 + 0.03 * Math.sin(u * 9 + i) + (v - 0.5) * 0.1 * (1 - u * 0.6);
      const swirl = turn + Math.sin(u * 13 + v * 5 + i) * 0.4;
      out.set(Math.cos(swirl) * r, 0.04 - u * 0.55, Math.sin(swirl) * r);
    }, 22, 3), arms);
  }
  for (let i = 0; i < 28; i += 1) {
    const [turn, long] = [i * 2.4, 0.6 + ((i * 7) % 10) * 0.09];
    const r = 0.13 + (i % 4) * 0.035;
    solid.add(skin((u, v, out) => {
      const bend = Math.sin(u * 5 + i) * 0.04 * u;
      out.set(Math.cos(turn) * (r + bend) + (v - 0.5) * 0.006, 0.02 - u * long, Math.sin(turn) * (r + bend) + (v - 0.5) * 0.006);
    }, 12, 1), arms);
  }
  return solid.build();
});

/** A herring gull with its wings out along z. */
export const gullShape = (): BufferGeometry => once('gull', () => {
  const solid = new Solid();
  const [white, grey, black] = [finish.painted('#f3f2ec', 0), finish.painted('#9ba5ab', 0), finish.painted('#1d2124', 0)];
  solid.add(turned([[-0.32, 0.01], [-0.22, 0.05], [0, 0.085], [0.14, 0.07], [0.22, 0.05], [0.3, 0.05], [0.36, 0.02], [0.37, 0]], 12).rotateZ(-Math.PI / 2), white);
  solid.add(rod([0.35, 0, 0], [0.43, -0.015, 0], 0.012, 6), finish.painted('#dba52c', 0));
  for (const side of [1, -1]) {
    const wing = (from: number, to: number) => skin((u, v, out) => {
      const far = from + (to - from) * u;
      const chord = 0.21 * (1 - far ** 2.2 * 0.85);
      const x = 0.06 + 0.1 * Math.sin(far * Math.PI) - 0.2 * far ** 2;
      out.set(x - v * chord, 0.05 + 0.025 * Math.sin(v * Math.PI), side * (0.05 + far * 0.62));
    }, 10, 3);
    solid.add(wing(0, 0.82), grey).add(wing(0.82, 1), black);
  }
  solid.add(skin((u, v, out) => out.set(-0.28 - u * 0.14, 0, (v - 0.5) * (0.06 + u * 0.14)), 2, 2), white);
  return solid.build();
});

