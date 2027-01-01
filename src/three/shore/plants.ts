import { BufferAttribute, BufferGeometry as Geometry, ConeGeometry, IcosahedronGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../maths';
import { rod } from '../shapes';
import { finish, Solid } from '../solid';

/** Three rings of branches with ragged ends, one metre tall together. */
export function spruce(): BufferGeometry {
  const ring = (radius: number, from: number, to: number, turn: number): BufferGeometry => {
    const cone = new ConeGeometry(radius, to - from, 8, 1, true).rotateY(turn).translate(0, (from + to) / 2, 0);
    const at = cone.getAttribute('position');
    for (let i = 0; i < at.count; i += 1) {
      // Every other branch is shorter, and hangs less.
      if (at.getY(i) < from + 0.01 && Math.round(((Math.atan2(at.getZ(i), at.getX(i)) + turn) / Math.PI) * 4) % 2 !== 0) at.setXYZ(i, at.getX(i) * 0.62, at.getY(i) + 0.07, at.getZ(i) * 0.62);
    }
    return cone;
  };
  const whole = mergeGeometries([ring(0.2, 0.05, 0.55, 0), ring(0.155, 0.3, 0.78, 0.4), ring(0.1, 0.55, 1, 0.1)]).toNonIndexed();
  whole.computeVertexNormals();
  return whole;
}

/** The same from so far away that only its outline shows, for the mirror in the sea. */
export const farSpruce = (): BufferGeometry => new ConeGeometry(0.15, 0.95, 5, 1, true).translate(0, 0.525, 0);

const bark = { ...finish.painted('#cfcac0', 0.5), roughness: 0.95 };
const needles = { ...finish.painted('#24331f', 0.1), roughness: 1 };
const LEAVES = ['#a3752a', '#8c5a22', '#77752f', '#b08a3a', '#6b6a2c'].map((colour) => ({ ...finish.painted(colour, 0.1), roughness: 1 }));
const SHADE = { ...finish.painted('#4d3d1c', 0.1), roughness: 1 };

/** A birch in autumn, seen from near by: a thin white trunk, and a tall crown of ragged sprays that hang. y = 0 is the ground. */
export function birch(tall: number, seed: string): BufferGeometry {
  const rng = createRng(seed);
  const lean = (rng.next() - 0.5) * 0.08 * tall;
  const solid = new Solid().add(rod([0, -0.4, 0], [lean, tall * 0.9, 0], tall * 0.013, 5), bark);
  for (let i = 0; i < 4; i += 1) {
    const [turn, y] = [i * 2.4 + rng.next(), tall * (0.34 + i * 0.12)];
    const at = (lean * y) / tall;
    solid.add(rod([at, y, 0], [at + Math.cos(turn) * tall * 0.13, y + tall * 0.14, Math.sin(turn) * tall * 0.13], tall * 0.006, 3), bark);
  }
  // How wide the crown is at each height: narrow at the top, widest a third of the way up.
  const wide = (f: number): number => tall * 0.2 * Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.88) ** 0.72);
  solid.add(new IcosahedronGeometry(1, 1).scale(tall * 0.115, tall * 0.25, tall * 0.115).translate(lean * 0.6, tall * 0.62, 0), SHADE);
  const sprays = LEAVES.map(() => ({ at: [] as number[], facing: [] as number[] }));
  for (let i = 0; i < 190; i += 1) {
    const f = rng.next();
    const turn = i * 2.39996;
    const [cos, sin, far] = [Math.cos(turn), Math.sin(turn), wide(f) * (0.62 + 0.42 * rng.next())];
    const y = tall * (0.3 + 0.72 * f);
    const size = tall * (0.05 + 0.04 * rng.next());
    const [x, z] = [(lean * y) / tall + cos * far, sin * far];
    // A spray is a narrow triangle that hangs outwards, now and then turned a little.
    const twist = (rng.next() - 0.5) * 1.3;
    const [sx, sz] = [Math.sin(turn + twist) * size * 0.62, -Math.cos(turn + twist) * size * 0.62];
    const { at, facing } = sprays[Math.floor(rng.next() ** 1.3 * LEAVES.length)]!;
    at.push(x - cos * size * 0.25 + sx, y + size * 0.7, z - sin * size * 0.25 + sz, x - cos * size * 0.25 - sx, y + size * (0.4 + 0.5 * rng.next()), z - sin * size * 0.25 - sz, x + cos * size * 0.35, y - size * 0.95, z + sin * size * 0.35);
    // The light falls on the crown as on one round thing.
    const up = (f - 0.35) * 1.3 + (rng.next() - 0.5) * 0.7;
    const long = Math.hypot(1, up);
    for (let k = 0; k < 3; k += 1) facing.push(cos / long, up / long, sin / long);
  }
  sprays.forEach(({ at, facing }, i) => {
    if (at.length === 0) return;
    const piece = new Geometry();
    piece.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    piece.setAttribute('normal', new BufferAttribute(new Float32Array(facing), 3));
    solid.add(piece, LEAVES[i]!);
  });
  return solid.build();
}

/** A spruce to put among other solid things. */
export const fir = (tall: number): BufferGeometry => new Solid().add(spruce().scale(tall, tall, tall), needles).build();
