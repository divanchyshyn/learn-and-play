import { BufferAttribute, BufferGeometry, CanvasTexture, ExtrudeGeometry, Path, Shape, SRGBColorSpace } from 'three';
import { finish, paint, Solid } from '../../three';
import { bar, beam, box, rod, turned } from '../../three/shapes';

/** The middle of the round opening and its radius, seen from the front. The wall faces +z, and the ground is at y = 0. */
export const DOOR = { x: 1.15, y: 1.75, radius: 1.3 } as const;
export const PANEL = { x: -1.75, y: 2 } as const;
/** The sides of the drums, and how far apart they are. */
export const DRUM = { radius: 0.52, wide: 0.44, apart: 0.62 } as const;

const steel = finish.steel;
const dark = finish.darkSteel;
const brass = finish.bronze;
const green = finish.painted('#2b4a45', 0.4);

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
export function frame(dials: number): BufferGeometry {
  const solid = new Solid();
  const { x, y, radius } = DOOR;
  solid.add(turned([[-0.6, radius + 0.02], [0.03, radius + 0.02], [0.1, radius + 0.08], [0.1, radius + 0.3], [0, radius + 0.34]], 56).rotateX(Math.PI / 2).translate(x, y, 0), dark);
  for (let i = 0; i < 20; i += 1) {
    const angle = (i / 20) * Math.PI * 2;
    solid.add(rod([x + Math.cos(angle) * (radius + 0.2), y + Math.sin(angle) * (radius + 0.2), 0.08], [x + Math.cos(angle) * (radius + 0.2), y + Math.sin(angle) * (radius + 0.2), 0.14], 0.04, 6), steel);
  }
  const hinge = x + radius + 0.24;
  for (const dy of [-0.62, 0.62]) solid.add(box(0.34, 0.36, 0.3, 0.04).translate(hinge + 0.05, y + dy, 0.2), dark);
  solid.add(rod([hinge, y - 0.95, 0.3], [hinge, y + 0.95, 0.3], 0.085, 14), steel);

  const wide = dials * DRUM.apart + 0.42;
  solid.add(box(wide, 2.02, 0.12, 0.04).translate(PANEL.x, PANEL.y, 0.06), green);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) solid.add(rod([PANEL.x + sx * (wide / 2 - 0.1), PANEL.y + sy * 0.91, 0.1], [PANEL.x + sx * (wide / 2 - 0.1), PANEL.y + sy * 0.91, 0.15], 0.04, 6), steel);
  // A housing with a window over each drum.
  const low = PANEL.y - 0.46;
  const high = PANEL.y + 0.46;
  for (const yy of [low, high]) solid.add(box(wide - 0.16, 0.12, 0.44, 0.03).translate(PANEL.x, yy, 0.3), dark);
  for (let i = 0; i <= dials; i += 1) solid.add(box(i % dials ? 0.13 : 0.12, 0.98, 0.44, 0.02).translate(PANEL.x + (i - dials / 2) * DRUM.apart, PANEL.y, 0.3), dark);
  // A pipe with the cable from the lock to the door.
  solid.add(rod([PANEL.x + wide / 2, PANEL.y - 0.7, 0.07], [x - radius - 0.3, PANEL.y - 0.7, 0.07], 0.035, 8), steel);
  return solid.build();
}

/** The door, closed, with its hinge at the origin and lying towards -x. */
export function door(): BufferGeometry {
  const solid = new Solid();
  const middle = -(DOOR.radius + 0.24);
  const { radius } = DOOR;
  solid.add(turned([[-0.5, 0], [-0.5, radius - 0.2], [-0.25, radius - 0.18], [-0.25, radius - 0.08], [-0.02, radius - 0.04], [0, radius - 0.02], [0.06, radius - 0.06], [0.08, radius - 0.2], [0.05, radius - 0.24], [0.05, 0.52], [0.09, 0.5], [0.09, 0]], 56).rotateX(Math.PI / 2).translate(middle, 0, -0.28), steel);
  // Ribs and bolts on the front, and the locking bolts around the rim.
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const at = (r: number, z: number) => [middle + Math.cos(angle) * r, Math.sin(angle) * r, z] as const;
    solid.add(rod(at(0.92, -0.24), at(0.92, -0.18), 0.05, 6), brass);
    solid.add(rod(at(radius - 0.3, -0.62), at(radius - 0.06, -0.62), 0.07, 10), steel);
  }
  for (const dy of [-0.62, 0.62]) solid.add(box(0.8, 0.2, 0.14, 0.04).translate(-0.4, dy, -0.12), dark).add(rod([0, dy - 0.14, 0], [0, dy + 0.14, 0], 0.13, 14), dark);
  return solid.build();
}

/** The wheel that draws the bolts, turning around z. */
export function wheel(): BufferGeometry {
  const solid = new Solid().add(turned([[0, 0], [0, 0.17], [0.22, 0.13], [0.26, 0.09], [0.26, 0]], 24).rotateX(Math.PI / 2), brass);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    solid.add(beam([0, 0, 0.17], [Math.cos(angle) * 0.56, Math.sin(angle) * 0.56, 0.2], 0.06, 0.05), steel);
    solid.add(rod([Math.cos(angle) * 0.56, Math.sin(angle) * 0.56, 0.18], [Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, 0.24], 0.045, 10), steel);
  }
  const ring = turned([[-0.035, 0.52], [-0.035, 0.59], [0.035, 0.59], [0.035, 0.52], [-0.035, 0.52]], 40).rotateX(Math.PI / 2).translate(0, 0, 0.2);
  return solid.add(ring, steel).build();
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
