import { BufferAttribute, BufferGeometry, CanvasTexture, ExtrudeGeometry, Path, Shape, SRGBColorSpace } from 'three';
import { finish, paint, Solid } from '../../three';
import type { Point } from '../../three';
import { bar, beam, box, cable, pipe, rod, turned } from '../../three/shapes';

/** The middle of the round opening and its radius, seen from the front. The wall faces +z, and the ground is at y = 0. */
export const DOOR = { x: 1.15, y: 1.75, radius: 1.3 } as const;
export const PANEL = { x: -1.75, y: 2 } as const;
/** The sides of the drums, and how far apart they are. */
export const DRUM = { radius: 0.52, wide: 0.44, apart: 0.62 } as const;

const steel = finish.steel;
const dark = finish.darkSteel;
const brass = finish.bronze;
const green = finish.painted('#2b4a45', 0.4);
const grey = finish.painted('#8b9296', 0.5);
const polished = { ...steel, roughness: 0.24, wear: 0.12 };

/** The lamp on the wall, over the plate with the drums. */
export const WALL_LAMP: Point = [PANEL.x, 3.58, 0.16];
/** Where the lamps that tell what was met are. */
export const lampAt = (i: number, lamps: number): Point => [PANEL.x + (i - (lamps - 1) / 2) * 0.36, PANEL.y - 0.78, 0.16];

/** A cap screw with six sides in its head, that stands out towards +z. */
const screw = (solid: Solid, [x, y, z]: Point, radius: number, material = steel): void => {
  solid.add(turned([[0, radius], [radius * 0.75, radius], [radius, radius * 0.8], [radius, radius * 0.5]], 10).rotateX(Math.PI / 2).translate(x, y, z), material);
  solid.add(rod([x, y, z], [x, y, z + radius * 0.45], radius * 0.5, 6), finish.painted('#14181a', 0));
};
/** Round the z axis, seen from the front. */
const around = (count: number, radius: number, z: number, put: (at: Point, angle: number) => void, from = 0): void => {
  for (let i = 0; i < count; i += 1) {
    const angle = from + (i / count) * Math.PI * 2;
    put([Math.cos(angle) * radius, Math.sin(angle) * radius, z], angle);
  }
};

/** The concrete wall with a round hole. */
export function wall(): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(-9, -1).lineTo(9, -1).lineTo(9, 4.6).lineTo(-9, 4.6).closePath();
  const hole = new Path();
  hole.absarc(DOOR.x, DOOR.y, DOOR.radius + 0.12, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -0.7);
}

/** What stands still: the frame of the door, the hinge, and the plate that carries the drums. */
export function frame(dials: number, lamps: number): BufferGeometry {
  const solid = new Solid();
  const { x, y, radius } = DOOR;
  solid.add(turned([[-0.6, radius + 0.02], [0.03, radius + 0.02], [0.1, radius + 0.08], [0.1, radius + 0.13], [0.07, radius + 0.135], [0.07, radius + 0.265], [0.1, radius + 0.27], [0.1, radius + 0.32], [0.06, radius + 0.35], [0, radius + 0.36]], 72).rotateX(Math.PI / 2).translate(x, y, 0), dark);
  around(24, radius + 0.2, 0.07, ([dx, dy, z]) => {
    solid.add(turned([[0, 0.055], [0.012, 0.055], [0.012, 0.03]], 14).rotateX(Math.PI / 2).translate(x + dx, y + dy, z), polished);
    screw(solid, [x + dx, y + dy, z + 0.01], 0.038);
  }, 0.13);
  // A bright sealing ring inside the frame.
  solid.add(turned([[0.02, radius + 0.005], [0.085, radius + 0.03], [0.1, radius + 0.06], [0.1, radius + 0.085]], 72).rotateX(Math.PI / 2).translate(x, y, 0.004), brass);
  const hinge = x + radius + 0.24;
  for (const dy of [-0.62, 0.62]) {
    solid.add(box(0.34, 0.36, 0.3, 0.04).translate(hinge + 0.05, y + dy, 0.2), dark).add(box(0.5, 0.62, 0.06, 0.02).translate(hinge + 0.14, y + dy, 0.03), dark);
    for (const sx of [-0.02, 0.3]) for (const sy of [-0.24, 0.24]) screw(solid, [hinge + sx, y + dy + sy, 0.06], 0.034);
    // Collars around the pin, and a nipple for grease.
    for (const sy of [-0.23, 0.23]) solid.add(turned([[-0.035, 0.09], [-0.035, 0.125], [0.035, 0.125], [0.035, 0.09]], 22).translate(hinge, y + dy + sy, 0.3), brass);
    solid.add(rod([hinge + 0.12, y + dy, 0.35], [hinge + 0.12, y + dy, 0.4], 0.016, 8), brass).add(rod([hinge + 0.12, y + dy, 0.4], [hinge + 0.12, y + dy, 0.425], 0.01, 8), brass);
  }
  for (const end of [-1, 1]) solid.add(turned([[0, 0.085], [0.02, 0.11], [0.05, 0.11], [0.09, 0.06], [0.1, 0]], 20).scale(1, end, 1).translate(hinge, y + end * 0.95, 0.3), polished);
  solid.add(rod([hinge, y - 0.95, 0.3], [hinge, y + 0.95, 0.3], 0.085, 14), steel);

  const wide = dials * DRUM.apart + 0.42;
  solid.add(box(wide, 2.02, 0.12, 0.04).translate(PANEL.x, PANEL.y, 0.06), green);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(solid, [PANEL.x + sx * (wide / 2 - 0.1), PANEL.y + sy * 0.91, 0.12], 0.042);
  // A raised rim around the plate, and a bezel around every lamp.
  for (const sy of [-1, 1]) solid.add(box(wide + 0.05, 0.04, 0.07, 0.012).translate(PANEL.x, PANEL.y + sy * 1.005, 0.1), green);
  for (const sx of [-1, 1]) solid.add(box(0.04, 2.02, 0.07, 0.012).translate(PANEL.x + sx * (wide / 2 + 0.005), PANEL.y, 0.1), green);
  for (let i = 0; i < lamps; i += 1) {
    const [lx, ly] = lampAt(i, lamps);
    solid.add(turned([[0, 0.13], [0.035, 0.13], [0.06, 0.115], [0.06, 0.092], [0.02, 0.088]], 26).rotateX(Math.PI / 2).translate(lx, ly, 0.118), polished);
  }
  // A housing with a window over each drum.
  const low = PANEL.y - 0.46;
  const high = PANEL.y + 0.46;
  for (const yy of [low, high]) solid.add(box(wide - 0.16, 0.12, 0.44, 0.03).translate(PANEL.x, yy, 0.3), dark);
  for (let i = 0; i <= dials; i += 1) solid.add(box(i % dials ? 0.13 : 0.12, 0.98, 0.44, 0.02).translate(PANEL.x + (i - dials / 2) * DRUM.apart, PANEL.y, 0.3), dark);
  for (let i = 0; i <= dials; i += 1) for (const yy of [low, high]) screw(solid, [PANEL.x + (i - dials / 2) * DRUM.apart, yy, 0.52], 0.027, brass);
  // An arrow at each end that points at the row of digits that counts.
  for (const side of [-1, 1]) solid.add(rod([0, 0, 0], [0, 0, 0.025], 0.045, 3).rotateZ(side * Math.PI / 2).translate(PANEL.x + side * (dials / 2) * DRUM.apart, PANEL.y, 0.52), finish.painted('#e0a52a', 0.1));
  // A pipe with the cable from the lock to the door, held by clamps.
  const line = PANEL.y - 0.7;
  solid.add(rod([PANEL.x + wide / 2, line, 0.07], [x - radius - 0.3, line, 0.07], 0.035, 12), steel);
  for (const [at, towards] of [[PANEL.x + wide / 2, 1], [x - radius - 0.33, -1]] as const) solid.add(turned([[0, 0.065], [0.04, 0.065], [0.055, 0.05], [0.1, 0.05], [0.1, 0.03]], 6).rotateZ(-towards * Math.PI / 2).translate(at, line, 0.07), brass);

  // A lamp in a cage, with its pipe down to the plate and one more along the wall.
  const [wx, wy] = WALL_LAMP;
  solid.add(turned([[0, 0.2], [0.05, 0.2], [0.08, 0.17], [0.08, 0.14]], 26).rotateX(Math.PI / 2).scale(1.5, 1, 1).translate(wx, wy, 0), dark);
  for (const dx of [-0.13, 0, 0.13]) solid.add(cable([[wx + dx, wy - 0.17, 0.07], [wx + dx, wy - 0.13, 0.2], [wx + dx, wy, 0.25], [wx + dx, wy + 0.13, 0.2], [wx + dx, wy + 0.17, 0.07]], 0.01, 14, 6), steel);
  solid.add(cable([[wx - 0.27, wy, 0.07], [wx - 0.2, wy, 0.2], [wx, wy, 0.25], [wx + 0.2, wy, 0.2], [wx + 0.27, wy, 0.07]], 0.01, 16, 6), steel);
  solid.add(rod([wx, wy - 0.18, 0.05], [wx, PANEL.y + 1, 0.05], 0.026, 10), grey).add(pipe([[-7, wy, 0.05], [wx - 0.28, wy, 0.05]], 0.026), grey);
  solid.add(pipe([[wx + 0.28, wy, 0.05], [6.5, wy, 0.05]], 0.026, 0.1, 10), grey);
  for (const cx of [-5.5, -4, -2.75, -0.6, 0.6, 1.9, 3.2, 4.6]) {
    solid.add(box(0.07, 0.085, 0.07, 0.01).translate(cx, wy, 0.045), dark);
    for (const sy of [-1, 1]) screw(solid, [cx, wy + sy * 0.065, 0.005], 0.015);
  }
  // Steel along the foot of the wall, and a cabinet beside the door.
  for (let k = 0; k < 7; k += 1) {
    const from = -7 + k * 2;
    solid.add(box(1.97, 0.3, 0.03, 0.008).translate(from + 1, 0.16, 0.015), finish.painted('#4a5458', 0.85));
    for (const dx of [0.12, 1, 1.88]) screw(solid, [from + dx, 0.24, 0.03], 0.018);
  }
  return solid.build();
}

/** The door, closed, with its hinge at the origin and lying towards -x. */
export function door(): BufferGeometry {
  const solid = new Solid();
  const middle = -(DOOR.radius + 0.24);
  const { radius } = DOOR;
  solid.add(turned([[-0.5, 0], [-0.5, radius - 0.2], [-0.25, radius - 0.18], [-0.25, radius - 0.08], [-0.02, radius - 0.04], [0, radius - 0.02], [0.06, radius - 0.06], [0.08, radius - 0.2], [0.05, radius - 0.24], [0.05, radius - 0.29], [0.035, radius - 0.3], [0.035, radius - 0.33], [0.05, radius - 0.34], [0.05, 0.82], [0.035, 0.81], [0.035, 0.785], [0.05, 0.775], [0.05, 0.53], [0.09, 0.5], [0.09, 0.4], [0.075, 0.39], [0.075, 0.33], [0.09, 0.32], [0.09, 0]], 72).rotateX(Math.PI / 2).translate(middle, 0, -0.28), steel);
  // Ribs and bolts on the front, and the locking bolts around the rim.
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const at = (r: number, z: number): Point => [middle + Math.cos(angle) * r, Math.sin(angle) * r, z];
    solid.add(turned([[0, 0.075], [0.014, 0.075], [0.014, 0.04]], 18).rotateX(Math.PI / 2).translate(...at(0.885, -0.232)), polished);
    screw(solid, at(0.885, -0.222), 0.046, brass);
    solid.add(rod(at(radius - 0.3, -0.62), at(radius - 0.06, -0.62), 0.07, 10), steel);
  }
  // Small screws by the edge and around the hub, and the rods that push the bolts out, under three covers.
  around(36, radius - 0.13, -0.212, ([dx, dy, z]) => screw(solid, [middle + dx, dy, z], 0.017));
  around(8, 0.455, -0.19, ([dx, dy, z]) => screw(solid, [middle + dx, dy, z], 0.02, brass), 0.2);
  for (const angle of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) {
    const put = (g: BufferGeometry) => g.rotateZ(angle).translate(middle, 0, 0);
    solid.add(put(box(0.24, 0.13, 0.05, 0.015).translate(0.655, 0, -0.21)), dark);
    for (const sx of [-0.085, 0.085]) solid.add(put(turned([[0, 0.016], [0.014, 0.016], [0.014, 0]], 10).rotateX(Math.PI / 2).translate(0.655 + sx, 0, -0.186)), steel);
  }
  for (const dy of [-0.62, 0.62]) for (const dx of [-0.72, -0.5, -0.28]) screw(solid, [dx, dy, -0.052], 0.032);
  for (const dy of [-0.62, 0.62]) solid.add(box(0.8, 0.2, 0.14, 0.04).translate(-0.4, dy, -0.12), dark).add(rod([0, dy - 0.14, 0], [0, dy + 0.14, 0], 0.13, 14), dark);
  return solid.build();
}

/** The wheel that draws the bolts, turning around z. */
export function wheel(): BufferGeometry {
  const solid = new Solid().add(turned([[0, 0], [0, 0.17], [0.22, 0.13], [0.25, 0.11], [0.27, 0.09], [0.27, 0.05], [0.255, 0.04], [0.255, 0]], 32).rotateX(Math.PI / 2), brass);
  around(6, 0.115, 0.225, ([x, y, z]) => screw(solid, [x, y, z], 0.014));
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    solid.add(beam([0, 0, 0.17], [Math.cos(angle) * 0.56, Math.sin(angle) * 0.56, 0.2], 0.06, 0.05), steel);
    // A collar on each spoke, and a turned grip with a ball at its end.
    solid.add(turned([[0.49, 0.04], [0.5, 0.05], [0.53, 0.05], [0.54, 0.04]], 14).rotateZ(angle - Math.PI / 2).translate(0, 0, 0.2), brass);
    solid.add(turned([[0.58, 0.028], [0.6, 0.042], [0.63, 0.034], [0.69, 0.046], [0.75, 0.04], [0.765, 0.03], [0.79, 0.05], [0.825, 0.05], [0.85, 0.03], [0.855, 0]], 16).rotateZ(angle - Math.PI / 2).translate(0, 0, 0.2), polished);
  }
  const ring = turned(Array.from({ length: 11 }, (_, i) => [Math.sin((i / 10) * Math.PI * 2) * 0.036, 0.555 - Math.cos((i / 10) * Math.PI * 2) * 0.036] as const), 56).rotateX(Math.PI / 2).translate(0, 0, 0.2);
  return solid.add(ring, polished).build();
}

/** The room behind the door: shelves with cash boxes, bars and bundles of notes. */
export function room(): BufferGeometry {
  const solid = new Solid();
  const grey = finish.painted('#7d7a72', 0.6);
  solid.add(bar(4.4, 0.1, 3.2).translate(DOOR.x, 0.32, -2.3), grey);
  solid.add(bar(4.4, 0.1, 3.2).translate(DOOR.x, 3.5, -2.3), grey);
  solid.add(bar(4.4, 3.4, 0.1).translate(DOOR.x, 1.8, -3.6), grey);
  for (const side of [-1, 1]) solid.add(bar(0.1, 3.4, 3.2).translate(DOOR.x + side * 2.2, 1.8, -2.3), grey);
  for (const y of [0.85, 1.55, 2.25]) {
    solid.add(bar(3, 0.05, 0.6).translate(DOOR.x, y, -3.1), dark);
    for (let i = 0; i < 6; i += 1) {
      const x = DOOR.x - 1.2 + i * 0.48;
      const kind = (i + Math.round(y * 10)) % 3;
      if (kind === 0) solid.add(box(0.4, 0.26, 0.42, 0.03).translate(x, y + 0.16, -3.05), finish.painted(i % 2 ? '#8a2a1c' : '#27506a', 0.3));
      else if (kind === 1) for (let k = 0; k < 6; k += 1) solid.add(box(0.11, 0.07, 0.34, 0.012).translate(x - 0.12 + (k % 3) * 0.12, y + 0.06 + Math.floor(k / 3) * 0.075, -3.02), { ...brass, colour: '#d9a032' });
      else for (let k = 0; k < 4; k += 1) solid.add(bar(0.17, 0.09, 0.32).translate(x - 0.1 + (k % 2) * 0.2, y + 0.08 + Math.floor(k / 2) * 0.095, -3.02), finish.painted(k % 2 ? '#7f9c7c' : '#a8735a', 0.05));
    }
  }
  for (const side of [-1.5, 1.5]) solid.add(bar(0.06, 2.4, 0.06).translate(DOOR.x + side, 1.5, -2.82), dark);
  solid.add(box(1.1, 0.05, 0.12, 0.02).translate(DOOR.x, 3.4, -2), finish.painted('#f3ead2', 0));
  return solid.build();
}

/** The milled rims on both sides of a drum, to turn it by. They turn with it. */
export function rims(): BufferGeometry {
  const solid = new Solid();
  const { radius, wide } = DRUM;
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 - 0.018);
    solid.add(turned([[-0.018, radius - 0.1], [-0.018, radius + 0.008], [0.018, radius + 0.008], [0.018, radius - 0.1]], 50).rotateZ(Math.PI / 2).translate(x, 0, 0), brass);
    for (let k = 0; k < 50; k += 1) solid.add(bar(0.034, 0.018, 0.016).translate(0, radius + 0.008, 0).rotateX((k / 50) * Math.PI * 2).translate(x, 0, 0), brass);
  }
  return solid.build();
}

/** Ten flat sides around the x axis, each with its part of the picture. Side n faces +z when it is turned back by n tenths. */
export function drum(): BufferGeometry {
  const { radius, wide } = DRUM;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let n = 0; n < 10; n += 1) {
    const angle = (edge: number) => -((n + edge) / 10) * Math.PI * 2;
    const [top, bottom] = [angle(-0.5), angle(0.5)];
    const k = positions.length / 3;
    for (const [x, a, u, v] of [[-1, bottom, 0, 0], [1, bottom, 1, 0], [1, top, 1, 1], [-1, top, 0, 1]] as const) {
      positions.push((x * wide) / 2, Math.sin(a) * radius, Math.cos(a) * radius);
      uvs.push(u, (9 - n + v) / 10);
    }
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  geometry.dispose();
  return flat;
}

/** The digits 0 to 9 from the top down, white on black. `ready` is called when the font has arrived. */
export function digits(ready: () => void): CanvasTexture {
  const cell = 128;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [160, cell * 10];
  const context = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const font = `600 ${cell * 0.86}px 'Lexend Variable', sans-serif`;
  const draw = () => {
    for (let n = 0; n < 10; n += 1) {
      context.fillStyle = '#1a1e20';
      context.fillRect(0, n * cell, canvas.width, cell);
      context.fillStyle = '#50585b';
      context.fillRect(0, n * cell, canvas.width, 3);
      context.fillStyle = paint.white;
      context.font = font;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(String(n), canvas.width / 2, (n + 0.54) * cell);
    }
    texture.needsUpdate = true;
    ready();
  };
  draw();
  void document.fonts?.load(font, '0123456789').then(draw);
  return texture;
}
