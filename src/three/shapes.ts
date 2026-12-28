import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CurvePath, CylinderGeometry, LatheGeometry, LineCurve3,
  Matrix4, QuadraticBezierCurve3, Quaternion, TubeGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** A small modelling toolbox: the shapes a yard would cut, bend, roll or weld. In metres. */

export type Point = readonly [x: number, y: number, z: number];

const UP = new Vector3(0, 1, 0);
const vec = (p: Point): Vector3 => new Vector3(p[0], p[1], p[2]);

/** A plate from a formula: u and v run 0..1. It faces the side where u × v points. */
export function skin(shape: (u: number, v: number, out: Vector3) => void, alongU: number, alongV: number): BufferGeometry {
  const positions = new Float32Array((alongU + 1) * (alongV + 1) * 3);
  const uvs = new Float32Array((alongU + 1) * (alongV + 1) * 2);
  const at = new Vector3();
  const indices: number[] = [];
  const row = alongV + 1;
  for (let i = 0; i <= alongU; i += 1) {
    for (let j = 0; j <= alongV; j += 1) {
      const k = i * row + j;
      shape(i / alongU, j / alongV, at);
      at.toArray(positions, k * 3);
      uvs.set([i / alongU, j / alongV], k * 2);
      if (i < alongU && j < alongV) indices.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A box with slightly rounded edges, which catch the light as real ones do. */
export const box = (x: number, y: number, z: number, edge = 0.03): BufferGeometry => new RoundedBoxGeometry(x, y, z, 1, edge);

/** A plain box, for things that are small or many. */
export const bar = (x: number, y: number, z: number): BufferGeometry => new BoxGeometry(x, y, z);

/** Stands a shape modelled along +y between two points. */
function between(from: Point, to: Point, make: (length: number) => BufferGeometry): BufferGeometry {
  const [a, b] = [vec(from), vec(to)];
  const along = b.clone().sub(a);
  const turn = new Quaternion().setFromUnitVectors(UP, along.clone().normalize());
  return make(along.length()).applyMatrix4(new Matrix4().compose(a.add(b).multiplyScalar(0.5), turn, new Vector3(1, 1, 1)));
}

export const beam = (from: Point, to: Point, width: number, depth = width): BufferGeometry =>
  between(from, to, (length) => new BoxGeometry(width, length, depth));

export const rod = (from: Point, to: Point, radius: number, sides = 8): BufferGeometry =>
  between(from, to, (length) => new CylinderGeometry(radius, radius, length, sides));

/** Turned on a lathe around the y axis, from [height, radius] pairs. Sharp corners stay sharp. */
export function turned(profile: readonly (readonly [y: number, radius: number])[], segments = 24): BufferGeometry {
  const pieces: Vector2[][] = [[]];
  profile.forEach(([y, radius], i) => {
    const point = new Vector2(radius, y);
    pieces.at(-1)!.push(point);
    const [before, after] = [profile[i - 1], profile[i + 1]];
    if (!before || !after) return;
    const turn = Math.atan2(radius - before[1], y - before[0]) - Math.atan2(after[1] - radius, after[0] - y);
    if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > 0.55) pieces.push([point.clone()]);
  });
  return mergeGeometries(pieces.filter((piece) => piece.length > 1).map((piece) => new LatheGeometry(piece, segments)));
}

/** Bent tube with real corner radii, as from a pipe bender. */
export function pipe(points: readonly Point[], radius: number, bend = 0.15, sides = 8): BufferGeometry {
  if (points.length === 2) return rod(points[0]!, points[1]!, radius, sides);
  const path = new CurvePath<Vector3>();
  let from = vec(points[0]!);
  for (let i = 1; i < points.length - 1; i += 1) {
    const corner = vec(points[i]!);
    const [into, out] = [corner.clone().sub(from), vec(points[i + 1]!).sub(corner)];
    const cut = Math.min(bend, into.length() * 0.45, out.length() * 0.45);
    const start = corner.clone().addScaledVector(into.normalize(), -cut);
    const end = corner.clone().addScaledVector(out.normalize(), cut);
    path.add(new LineCurve3(from, start));
    path.add(new QuadraticBezierCurve3(start, corner, end));
    from = end;
  }
  path.add(new LineCurve3(from, vec(points.at(-1)!)));
  return new TubeGeometry(path as unknown as LineCurve3, points.length * 8, radius, sides, false);
}

/** Rope, hose or a rubber strip through the given points. */
export function cable(points: readonly Point[], radius: number, steps = points.length * 6, sides = 6): BufferGeometry {
  return new TubeGeometry(new CatmullRomCurve3(points.map(vec), false, 'centripetal'), steps, radius, sides, false);
}

/** A flat panel with four corners, counted anticlockwise as seen from the front. */
export function panel(corners: readonly [Point, Point, Point, Point], thickness = 0.03): BufferGeometry {
  const [a, b, c, d] = corners.map(vec) as [Vector3, Vector3, Vector3, Vector3];
  const out = b.clone().sub(a).cross(d.clone().sub(a)).normalize().multiplyScalar(thickness);
  const [e, f, g, h] = [a, b, c, d].map((p) => p.clone().add(out)) as [Vector3, Vector3, Vector3, Vector3];
  const faces = [[e, f, g, h], [a, b, f, e], [b, c, g, f], [c, d, h, g], [d, a, e, h]] as const;
  const geometry = new BufferGeometry();
  geometry.setFromPoints(faces.flat() as Vector3[]);
  geometry.setIndex(faces.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)));
  geometry.computeVertexNormals();
  return geometry;
}

/** The outline of a rectangle with round corners, anticlockwise from above, as [x, z]. */
export function outline(x0: number, x1: number, half: number, front = 0.4, back = 0.2, steps = 6): [number, number][] {
  const points: [number, number][] = [];
  const corner = (x: number, z: number, radius: number, start: number) => {
    for (let i = 0; i <= steps; i += 1) {
      const angle = start + (i / steps) * (Math.PI / 2);
      points.push([x + Math.cos(angle) * radius, z - Math.sin(angle) * radius]);
    }
  };
  corner(x1 - front, front - half, front, 0);
  corner(x0 + back, back - half, back, Math.PI / 2);
  corner(x0 + back, half - back, back, Math.PI);
  corner(x1 - front, half - front, front, Math.PI * 1.5);
  return points;
}

/** Walls through outlines at given heights, with a lid. Every level keeps a crisp edge. */
export function walls(levels: readonly { y: number; line: readonly (readonly [number, number])[] }[], lid = true): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  for (let i = 1; i < levels.length; i += 1) {
    const [low, high] = [levels[i - 1]!, levels[i]!];
    const count = low.line.length;
    pieces.push(skin((u, v, out) => {
      const k = Math.round(u * count) % count;
      const [a, b] = [low.line[k]!, high.line[k]!];
      out.set(a[0] + (b[0] - a[0]) * v, low.y + (high.y - low.y) * v, a[1] + (b[1] - a[1]) * v);
    }, count, 1));
  }
  if (lid) {
    const top = levels.at(-1)!;
    const count = top.line.length;
    const middle = top.line.reduce((sum, [x]) => sum + x, 0) / count;
    pieces.push(skin((u, v, out) => {
      const [x, z] = top.line[Math.round(u * count) % count]!;
      out.set(middle + (x - middle) * (1 - v), top.y, z * (1 - v));
    }, count, 1));
  }
  return mergeGeometries(pieces);
}

/** Trapezoid sheet, as on sheds and containers. It faces +z, from x = 0 and y = 0. */
export function corrugated(width: number, height: number, pitch = 0.28, depth = 0.05): BufferGeometry {
  const waves = Math.max(1, Math.round(width / pitch));
  const step = width / waves;
  const profile: [number, number][] = [];
  for (let i = 0; i < waves; i += 1) {
    for (const [f, z] of [[0, 0], [0.3, 0], [0.45, depth], [0.85, depth], [1, 0]] as const) profile.push([(i + f) * step, z]);
  }
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 1; i < profile.length; i += 1) {
    const [[ax, az], [bx, bz]] = [profile[i - 1]!, profile[i]!];
    if (bx - ax < 1e-6) continue;
    const k = positions.length / 3;
    positions.push(ax, 0, az, bx, 0, bz, bx, height, bz, ax, height, az);
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A lattice girder between two points: four chords with bracing, as in a crane jib. */
export function lattice(from: Point, to: Point, wide: number, high: number, bays: number, chord = 0.12, endScale = 1): BufferGeometry {
  const [a, b] = [vec(from), vec(to)];
  const along = b.clone().sub(a).normalize();
  const side = new Vector3().crossVectors(along, UP);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize();
  const top = new Vector3().crossVectors(side, along);
  const corner = (bay: number, k: number): Point => {
    const f = bay / bays;
    const scale = 1 + (endScale - 1) * f;
    const p = a.clone().lerp(b, f)
      .addScaledVector(side, ((k === 0 || k === 3 ? -1 : 1) * wide * scale) / 2)
      .addScaledVector(top, ((k < 2 ? -1 : 1) * high * scale) / 2);
    return [p.x, p.y, p.z];
  };
  const pieces: BufferGeometry[] = [];
  for (let k = 0; k < 4; k += 1) {
    pieces.push(beam(corner(0, k), corner(bays, k), chord));
    for (let bay = 0; bay < bays; bay += 1) {
      const next = (k + 1) % 4;
      pieces.push(beam(corner(bay, k), corner(bay, next), chord * 0.55));
      pieces.push((bay + k) % 2 ? beam(corner(bay, k), corner(bay + 1, next), chord * 0.55) : beam(corner(bay, next), corner(bay + 1, k), chord * 0.55));
    }
  }
  return mergeGeometries(pieces);
}

/** Twisted propeller blades and hub around the x axis: coarse at the hub, fine at the tip. */
export function propeller(blades: number, radius: number, hub: number, pitch: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let blade = 0; blade < blades; blade += 1) {
    const start = (blade / blades) * Math.PI * 2;
    parts.push(skin((u, v, out) => {
      const r = hub * 0.8 + (radius - hub * 0.8) * u;
      const twist = Math.atan(pitch / (2 * Math.PI * r));
      const chord = radius * (0.5 + 0.4 * Math.sin(u * Math.PI * 0.8)) * Math.sqrt(1 - u ** 6 * 0.6);
      const c = (Math.cos(v * Math.PI * 2) * chord) / 2;
      const t = Math.sin(v * Math.PI * 2) * radius * 0.03 * (1.3 - u);
      const arc = (c * Math.cos(twist) - t * Math.sin(twist)) / r + start + u * 0.35;
      out.set(c * Math.sin(twist) + t * Math.cos(twist), Math.cos(arc) * r, Math.sin(arc) * r);
    }, 8, 14));
  }
  const boss = turned([[-1.4 * hub, 0], [-1.2 * hub, 0.5 * hub], [-0.6 * hub, 0.9 * hub], [0, hub], [1.2 * hub, 0.95 * hub], [1.2 * hub, 0]], 20).rotateZ(-Math.PI / 2);
  return mergeGeometries([...parts, boss]);
}
