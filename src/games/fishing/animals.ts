import type { BufferGeometry } from 'three';
import { finish, Solid } from '../../three';
import { rod, skin, turned } from '../../three/shapes';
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

const orca: Species = {
  body: [
    [-0.42, 0.008, 0.022, 0.022], [-0.32, 0.026, 0.05, 0.05], [-0.14, 0.074, 0.094, 0.09], [0.06, 0.104, 0.114, 0.116],
    [0.22, 0.1, 0.102, 0.112], [0.36, 0.074, 0.07, 0.08], [0.45, 0.042, 0.034, 0.05], [0.49, 0.018, 0.006, 0.022], [0.5, 0.002, -0.004, 0.006],
  ],
  paint: (x, high) => {
    const spot = (at: number, wide: number, up: number, tall: number): number => 1 - step(0.75, 1.05, Math.hypot((x - at) / wide, (high - up) / tall));
    // White below, with a lobe that goes up the side, a patch by the eye, and a grey saddle.
    const belly = step(0.08, 0, high + 0.52 - 0.34 * Math.exp(-(((x + 0.15) / 0.07) ** 2)) + 0.3 * step(0.02, 0.2, x) * step(0.4, 0.25, x) * 0.5);
    const saddle = 0.75 * spot(-0.09, 0.075, 0.95, 0.3);
    return mix(mix('#0a0d10', '#8b9498', saddle), '#eef0ee', Math.max(belly, spot(0.35, 0.05, 0.2, 0.17)));
  },
  fins: [
    sail([0.09, -0.05], [0.108, 0.108], [-0.055, 0.31], '#0a0d10'),
    { ...breast(0.27, -0.055, 0.075, 0.17, '#0a0d10') },
    { lead: [[-0.36, 0, 0.01], [-0.42, 0, 0.09], [-0.5, 0, 0.15]], trail: [[-0.45, 0, 0], [-0.46, 0, 0.06], [-0.5, 0, 0.15]], pair: true, colour: '#0a0d10' },
  ],
  eye: { at: [0.395, 0.004, 0.06], radius: 0.007, ring: '#20262a' },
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

const made = new Map<string, BufferGeometry>();
const once = (name: string, make: () => BufferGeometry): BufferGeometry => {
  const geometry = made.get(name) ?? make();
  made.set(name, geometry);
  return geometry;
};
export const herringShape = (): BufferGeometry => once('herring', () => build(herring, 10, 8));
export const orcaShape = (): BufferGeometry => once('orca', () => build(orca, 110, 44));
export const sealShape = (): BufferGeometry => once('seal', () => build(seal, 64, 28));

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

