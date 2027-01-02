import { BufferAttribute, CanvasTexture, ExtrudeGeometry, Shape, SRGBColorSpace, TorusGeometry, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import { finish, paint, Solid } from '../../three';
import { bar, box, rod, turned } from '../../three/shapes';
import type { Point } from '../../three';
import { angleOfHour, angleOfMinute, at, FIGURES, FIVES } from './face';
import type { Face } from './face';

const STEEL = finish.steel;
const DARK = finish.darkSteel;
const WHITE = finish.painted('#dfe0d8', 0.35);
const GLASS = finish.glass;

/** The radius of the face of the station clock, and how high its middle is above the quay. */
export const FACE = 1.9;
export const HUB = 3.6;

/** The post of the station clock, with its casing and steel rim. The face is at z = 0.16. */
export function clockPost(): BufferGeometry {
  const solid = new Solid();
  const iron = finish.painted('#22343a', 0.5);
  solid.add(turned([[0, 0.5], [0.12, 0.5], [0.2, 0.34], [0.5, 0.2], [0.7, 0.16], [HUB - FACE, 0.14]], 20), iron);
  solid.add(turned([[0, 0.2], [0.08, 0.17], [0.16, 0]], 20).translate(0, HUB - FACE - 0.14, 0), finish.bronze);
  // A drum behind the face, round it a rim of steel, and a small cap on top.
  solid.add(turned([[-0.16, 0], [-0.16, FACE + 0.08], [0.13, FACE + 0.08], [0.13, 0]], 56).rotateX(Math.PI / 2).translate(0, HUB, 0), iron);
  solid.add(new TorusGeometry(FACE + 0.06, 0.075, 12, 72).translate(0, HUB, 0.17), STEEL);
  solid.add(turned([[0, 0.22], [0.18, 0.12], [0.3, 0.03], [0.4, 0]], 16).translate(0, HUB + FACE + 0.08, 0), finish.bronze);
  return solid.build();
}

/** A hand as a flat piece of black steel, from its tail to its tip, pointing up. */
function hand(length: number, tail: number, wide: number, tip: number): BufferGeometry {
  const shape = new Shape([
    new Vector2(-wide / 2, -tail), new Vector2(wide / 2, -tail), new Vector2(tip / 2, length - 0.06), new Vector2(0, length), new Vector2(-tip / 2, length - 0.06),
  ]);
  return new ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false });
}
export const hourHand = () => new Solid().add(hand(FACE * 0.52, FACE * 0.14, 0.19, 0.13), finish.painted('#111518', 0.1)).build();
export const minuteHand = () => new Solid().add(hand(FACE * 0.86, FACE * 0.18, 0.13, 0.06), finish.painted('#7c1f14', 0.1)).build();
export const pin = () => new Solid().add(turned([[0, 0.11], [0.06, 0.1], [0.11, 0]], 20).rotateX(Math.PI / 2), finish.bronze).build();

/** Pixels across the face. */
const PIXELS = 1024;

/** Paints the face: white enamel, the marks, the figures and what helps. */
export function paintFace(canvas: HTMLCanvasElement, face: Face): void {
  const c = canvas.getContext('2d')!;
  const r = PIXELS / 2;
  c.setTransform(1, 0, 0, 1, r, r);
  c.fillStyle = '#f2efe4';
  c.fillRect(-r, -r, PIXELS, PIXELS);
  const wedge = (from: number, to: number, far: number, colour: string) => {
    c.beginPath();
    c.moveTo(0, 0);
    // The canvas counts from three o'clock.
    c.arc(0, 0, far, from - Math.PI / 2, to - Math.PI / 2);
    c.closePath();
    c.fillStyle = colour;
    c.fill();
  };
  const text = (angle: number, far: number, words: string, size: number, colour: string, weight = 700) => {
    const [x, y] = at(angle, far);
    c.font = `${weight} ${size}px 'Lexend Variable', sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = colour;
    c.fillText(words, x, y);
  };
  // With the minutes written at the rim, the rest moves in to make room.
  const shrink = face.rim ? 0.84 : 1;
  if (face.shade) wedge(angleOfMinute(face.shade[0]), angleOfMinute(face.shade[1]), r * 0.95, 'rgb(40 110 170 / 42%)');
  if (face.sector !== undefined) wedge(angleOfHour(face.sector * 60), angleOfHour((face.sector + 1) * 60), r * FIGURES.hours, 'rgb(214 110 30 / 42%)');
  for (let minute = 0; minute < 60; minute += 1) {
    const five = minute % 5 === 0;
    const angle = angleOfMinute(minute);
    const [a, b] = [at(angle, r * (five ? 0.86 : 0.91) * shrink), at(angle, r * 0.96 * shrink)];
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineWidth = five ? 16 : 6;
    c.strokeStyle = '#161c20';
    c.stroke();
  }
  for (const [i] of FIVES.entries()) {
    const hour = i || 12;
    const angle = angleOfHour(i * 60);
    const far = r * FIGURES.hours * shrink;
    if (face.lit === hour) {
      const [x, y] = at(angle, far);
      c.beginPath();
      c.arc(x, y, r * 0.14, 0, Math.PI * 2);
      c.fillStyle = '#ffc94d';
      c.fill();
      c.lineWidth = 10;
      c.strokeStyle = '#a4480f';
      c.stroke();
    }
    text(angle, far, String(hour), r * 0.19, '#161c20');
    if (face.inner) text(angle, r * FIGURES.inner * shrink, String(i + 12 || 24), r * 0.1, '#1f5a7c', 600);
  }
  for (const minute of face.rim ?? []) text(angleOfMinute(minute), r * 0.89, String(minute), r * 0.135, '#8a3300');
}

export function faceTexture(): { canvas: HTMLCanvasElement; texture: CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIXELS;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { canvas, texture };
}

/** Along z: the ramp end at 0, and the bow at -LONG. */
const LONG = 19;
/** The car deck is as high as the quay, which is 2 above the sea. */
export const DECK = 2;

/** A car ferry seen from its ramp: the open car deck, the saloon above it and the bridge on top. */
export function ferry(): BufferGeometry {
  const solid = new Solid();
  const hull = finish.painted(paint.hullBlue, 0.45);
  const red = finish.painted(paint.hullRed, 0.5);
  const deck = finish.painted(paint.deck, 0.55);
  const wide = 7.4;
  // The hull, with a red bottom and a pointed bow.
  solid.add(box(wide, 1.45, LONG - 3, 0.2).translate(0, 1.15, -(LONG - 3) / 2), hull);
  solid.add(box(wide - 0.06, 0.55, LONG - 3.1, 0.1).translate(0, 0.25, -(LONG - 3) / 2), red);
  for (const side of [-1, 1]) {
    solid.add(box(wide * 0.62, 1.45, 3.6, 0.2).rotateY(side * 0.72).translate(side * wide * 0.19, 1.15, -(LONG - 3) - 0.35), hull);
    // The sides of the car deck, with openings to the air, and a rail on top.
    for (let z = 0.6; z < LONG - 4; z += 2.3) solid.add(box(0.22, 2.35, 0.5, 0.03).translate(side * (wide / 2 - 0.12), DECK + 1.15, -z), WHITE);
    solid.add(box(0.2, 0.85, LONG - 3.4, 0.03).translate(side * (wide / 2 - 0.12), DECK + 0.42, -(LONG - 3) / 2), WHITE);
    // A fender along the side.
    solid.add(bar(0.14, 0.22, LONG - 3.2).translate(side * (wide / 2 + 0.05), 1.7, -(LONG - 3) / 2), finish.rubber);
  }
  solid.add(box(wide - 0.4, 0.08, LONG - 2.4, 0.01).translate(0, DECK - 0.04, -(LONG - 2.4) / 2), deck);
  // Yellow lanes on the car deck.
  for (const x of [-1.7, 0, 1.7]) solid.add(bar(0.08, 0.02, LONG - 5).translate(x, DECK + 0.01, -(LONG - 5) / 2), finish.painted(paint.safetyYellow, 0.4));
  // The wall at the far end of the car deck.
  solid.add(box(wide - 0.4, 2.4, 0.25, 0.03).translate(0, DECK + 1.2, -(LONG - 4)), WHITE);
  // The deck above, and the saloon with its windows.
  const roof = DECK + 2.5;
  solid.add(box(wide + 0.1, 0.25, LONG - 5, 0.05).translate(0, roof, -(LONG - 5) / 2 - 0.4), WHITE);
  solid.add(box(wide - 1.3, 1.5, LONG - 8, 0.15).translate(0, roof + 0.85, -(LONG - 4) / 2 - 0.5), WHITE);
  for (const side of [-1, 1]) {
    for (let z = 2.9; z < LONG - 5.5; z += 1.25) solid.add(box(0.08, 0.62, 0.85, 0.02).translate(side * (wide / 2 - 0.63), roof + 1.05, -z), GLASS);
    const rail = side * (wide / 2 - 0.05);
    for (let z = 0.5; z < LONG - 5; z += 1.4) solid.add(bar(0.05, 0.75, 0.05).translate(rail, roof + 0.5, -z), STEEL);
    solid.add(bar(0.07, 0.07, LONG - 5.4).translate(rail, roof + 0.9, -(LONG - 5) / 2 - 0.4), STEEL);
  }
  for (let x = -2.4; x <= 2.4; x += 0.96) solid.add(box(0.72, 0.62, 0.08, 0.02).translate(x, roof + 1.05, -2.22), GLASS);
  // The bridge, wider than the saloon, with glass all around the front, a funnel and a mast.
  const high = roof + 1.6;
  solid.add(box(wide - 0.9, 0.16, 3.4, 0.04).translate(0, high + 0.08, -4), WHITE);
  solid.add(box(wide - 2.6, 1.15, 2.6, 0.12).translate(0, high + 0.7, -4), WHITE);
  solid.add(box(wide - 2.5, 0.55, 2.7, 0.05).translate(0, high + 0.82, -4), GLASS);
  solid.add(box(wide - 2.2, 0.14, 2.9, 0.05).translate(0, high + 1.34, -4), WHITE);
  solid.add(box(1.5, 2.1, 1.9, 0.35).translate(0, high + 1.0, -8.6), red);
  solid.add(box(1.54, 0.35, 1.94, 0.1).translate(0, high + 2.0, -8.6), finish.painted(paint.black, 0.3));
  solid.add(rod([0, high + 1.4, -4.4], [0, high + 3.6, -4.4], 0.07), STEEL);
  solid.add(bar(1.6, 0.06, 0.06).translate(0, high + 2.9, -4.4), STEEL);
  solid.add(box(1.0, 0.18, 0.25, 0.02).translate(0, high + 3.68, -4.4), WHITE);
  // Life rings on the saloon wall.
  for (const x of [-2.75, 2.75]) solid.add(new TorusGeometry(0.28, 0.08, 8, 20).translate(x, roof + 0.75, -2.17), finish.painted('#c0451f', 0.4));
  return solid.build();
}

/** A car that waits, seen along z with its nose towards -z. */
export function car(colour: string): BufferGeometry {
  const solid = new Solid();
  const body = finish.painted(colour, 0.25);
  solid.add(box(1.75, 0.55, 3.9, 0.2).translate(0, 0.68, 0), body);
  solid.add(box(1.55, 0.5, 1.9, 0.24).translate(0, 1.16, 0.25), body);
  solid.add(box(1.58, 0.32, 1.65, 0.1).translate(0, 1.18, 0.25), GLASS);
  for (const x of [-0.83, 0.83]) for (const z of [-1.25, 1.25]) {
    solid.add(rod([x - 0.13, 0.36, z], [x + 0.13, 0.36, z], 0.36, 16), finish.rubber);
    solid.add(rod([x - 0.14, 0.36, z], [x + 0.14, 0.36, z], 0.19, 12), STEEL);
  }
  for (const x of [-0.6, 0.6]) {
    solid.add(box(0.34, 0.14, 0.06, 0.02).translate(x, 0.74, 1.96), finish.painted('#b02014', 0));
    solid.add(box(0.34, 0.14, 0.06, 0.02).translate(x, 0.74, -1.96), finish.painted('#f4efdc', 0));
  }
  return solid.build();
}

/** The bridge down to the ferry, from the edge of the quay at z = 0 to -LINK, with rails along it. */
export const LINK = 1.6;
export function linkspan(): BufferGeometry {
  const solid = new Solid();
  solid.add(box(4.6, 0.18, LINK + 0.5, 0.04).translate(0, -0.06, -LINK / 2), DARK);
  for (let z = 0.15; z < LINK; z += 0.3) solid.add(bar(4.3, 0.03, 0.07).translate(0, 0.04, -z), STEEL);
  for (const x of [-2.4, 2.4]) {
    solid.add(bar(0.12, 0.12, LINK + 0.5).translate(x, 0.9, -LINK / 2), finish.painted(paint.safetyYellow, 0.5));
    for (const z of [0.1, LINK - 0.1]) solid.add(bar(0.1, 0.95, 0.1).translate(x, 0.45, -z), finish.painted(paint.safetyYellow, 0.5));
    solid.add(box(0.35, 2.6, 0.35, 0.05).translate(x * 1.08, -0.4, -LINK - 0.1), DARK);
  }
  return solid.build();
}

/** The post of the barrier, beside the lane. The pole turns about (0, ARM, 0). */
export const ARM = 1.05;
export function barrierPost(): BufferGeometry {
  const solid = new Solid();
  solid.add(box(0.42, 1.25, 0.42, 0.06).translate(0, 0.62, 0), finish.painted(paint.safetyYellow, 0.4));
  solid.add(box(0.5, 0.1, 0.5, 0.03).translate(0, 1.28, 0), DARK);
  return solid.build();
}
/** The pole, red and white, towards +x. */
export function barrierArm(): BufferGeometry {
  const solid = new Solid();
  const red = finish.painted('#b42b1a', 0.3);
  for (let i = 0; i < 8; i += 1) solid.add(bar(0.54, 0.16, 0.09).translate(0.27 + i * 0.54, 0, 0.26), i % 2 ? WHITE : red);
  solid.add(box(0.5, 0.34, 0.14, 0.03).translate(-0.3, 0, 0.26), DARK);
  return solid.build();
}

/** Posts with ropes and a bollard or two along the quay, and a low fence by the water. */
export function fence(points: readonly (readonly [from: Point, to: Point])[]): BufferGeometry {
  const solid = new Solid();
  for (const [from, to] of points) {
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const posts = Math.max(1, Math.round(long / 1.6));
    for (let i = 0; i <= posts; i += 1) {
      const t = i / posts;
      solid.add(bar(0.09, 1.05, 0.09).translate(from[0] + (to[0] - from[0]) * t, from[1] + 0.52, from[2] + (to[2] - from[2]) * t), DARK);
    }
    for (const y of [0.62, 1.04]) solid.add(rod([from[0], from[1] + y, from[2]], [to[0], to[1] + y, to[2]], 0.04, 6), STEEL);
  }
  return solid.build();
}

/** A soft shadow of a hand, painted on the face: the sun is too coarse for something so thin. */
export function flat(geometry: BufferGeometry): BufferGeometry {
  const copy = geometry.clone();
  const place = copy.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < place.count; i += 1) place.setZ(i, 0);
  return copy;
}
