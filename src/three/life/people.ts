import { Color, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, box, cable, rod, skin, turned } from '../shapes';
import type { Point } from '../shapes';
import { finish, Solid } from '../solid';
import type { Finish } from '../solid';
import { mix, step } from './fish';
import { cutAt, limb, sewn } from './limb';
import type { Cut } from './limb';

/**
 * People in work clothes, 1.8 m tall. They stand on y = 0 and look along +z, so that their left hand is at +x.
 * `person` is for where the player comes close, `standing` for everywhere else.
 */
export interface Look {
  jacket: string;
  trousers?: string;
  /** Reflective bands on the jacket and the trousers. */
  bands?: boolean;
  helmet?: string;
  /** A knitted cap, in place of a helmet. */
  cap?: string;
  hair?: string;
  /** Long hair, gathered behind. */
  long?: boolean;
  beard?: boolean;
  skin?: string;
  gloves?: string | null;
}

export interface Pose {
  /** Elbow and hand, on the left and on the right. */
  left?: readonly [elbow: Point, hand: Point];
  right?: readonly [elbow: Point, hand: Point];
  /** Degrees: how far the head is turned to the left, and bent down. */
  turn?: number;
  nod?: number;
  /** Metres the shoulders are ahead of the hips. */
  lean?: number;
  /** Behind a wheel or a desk: the legs are left out. */
  sits?: boolean;
  holds?: 'clipboard' | 'radio';
}

const SHOULDER = [0.18, 1.42] as const;
const HANGING = (side: number): readonly [Point, Point] => [[side * 0.265, 1.14, -0.03], [side * 0.27, 0.9, 0.07]];
/** One arm up, to show the crane where to go. */
export const SIGNAL: Pose = { left: [[0.37, 1.55, 0.05], [0.33, 1.84, 0.12]], right: [[-0.29, 1.17, -0.02], [-0.24, 1.2, 0.22]], nod: -14, holds: 'radio' };
/** One hand on the hip, the other explains. */
export const TALK: Pose = { left: [[0.29, 1.17, 0.03], [0.22, 1.2, 0.27]], right: [[-0.37, 1.18, -0.09], [-0.2, 1.01, 0.03]], turn: 8 };
export const LISTEN: Pose = { left: [[0.27, 1.15, 0.02], [0.1, 1.12, 0.25]], right: [[-0.27, 1.16, 0.02], [-0.1, 1.2, 0.25]], nod: 14, holds: 'clipboard' };
/** Bent over something that lies at the height of the knees. */
export const LIFT: Pose = { left: [[0.26, 1.1, 0.26], [0.2, 0.86, 0.42]], right: [[-0.26, 1.1, 0.26], [-0.2, 0.86, 0.42]], lean: 0.17, nod: 24 };
export const DRIVE: Pose = { left: [[0.27, 1.16, 0.1], [0.17, 1.18, 0.36]], right: [[-0.27, 1.16, 0.1], [-0.17, 1.18, 0.36]], sits: true };

const cloth = (colour: string, wear = 0.18): Finish => ({ ...finish.painted(colour, wear), roughness: 0.95 });
const reflective: Finish = { ...finish.painted('#dfe2d2', 0), roughness: 0.35 };
const sole = finish.rubber;

/** The face looks along +z, with the middle of the head at the origin. */
function head({ skin: tone = '#c49172', hair = '#3a281c', beard = false, long = false, helmet, cap }: Look): BufferGeometry {
  const solid = new Solid();
  const flesh: Finish = { ...finish.painted(tone, 0), roughness: 0.6 };
  const locks = cloth(hair, 0);
  const [sides, rows] = [16, 12];
  const face = (dx: number, dy: number, dz: number, out: Vector3): Vector3 => {
    const jaw = dy < 0 ? 1 - 0.3 * (-dy) ** 1.6 : 1;
    const front = Math.max(0, dz);
    let z = dz * (dz > 0 ? 0.092 : 0.102) * (dy < -0.3 ? 1 - 0.16 * (-dy - 0.3) * (dz < 0 ? 2.4 : 0) : 1);
    // Brows, the hollows for the eyes, cheeks and the chin.
    z += front * (0.006 * Math.exp(-(((dy - 0.28) / 0.13) ** 2)) - 0.009 * Math.exp(-(((Math.abs(dx) - 0.38) / 0.2) ** 2) - (((dy - 0.07) / 0.13) ** 2)) + 0.008 * Math.exp(-(((dy + 0.82) / 0.16) ** 2) - ((dx / 0.3) ** 2)));
    const cheek = 1 + 0.035 * front * Math.exp(-(((dy + 0.2) / 0.2) ** 2));
    return out.set(dx * 0.077 * jaw * cheek, dy * 0.118, z);
  };
  const [blush, shade] = [mix(tone, '#b8553f', 0.3), mix(tone, '#3a1d12', 0.3)];
  const whiskers = new Color(hair);
  solid.add(sewn(skin((u, v, out) => {
    const [a, b] = [u * Math.PI, Math.PI - v * Math.PI * 2];
    face(Math.sin(a) * Math.sin(b), -Math.cos(a), Math.sin(a) * Math.cos(b), out);
  }, rows, sides), rows + 1, sides + 1), flesh, (x, y, z) => {
    const cheek = Math.exp(-(((Math.abs(x) - 0.042) / 0.02) ** 2) - (((y + 0.024) / 0.022) ** 2)) * step(0, 0.05, z);
    const socket = Math.exp(-(((Math.abs(x) - 0.03) / 0.016) ** 2) - (((y - 0.01) / 0.012) ** 2)) * step(0, 0.05, z);
    const plain = mix(mix(tone, blush, cheek), shade, socket * 0.6);
    return beard ? mix(plain, whiskers, step(-0.03, -0.05, y) * step(-0.03, 0.01, z) * (Math.abs(x) < 0.02 && y > -0.062 ? 0.35 : 0.9)) : plain;
  });
  // Nose, lips, ears and neck.
  solid.add(limb([[0, 0.022, 0.082, 0.008, 0.008], [0, 0, 0.093, 0.009, 0.01], [0, -0.022, 0.103, 0.0125, 0.012]], { sides: 8, rings: 2 }), flesh);
  for (const side of [-1, 1]) solid.add(limb([[side * 0.008, -0.026, 0.094, 0.008], [side * 0.012, -0.026, 0.088, 0.007]], { sides: 6, rings: 1, front: [0, 1, 0] }), flesh);
  const lip = { ...flesh, colour: `#${mix(tone, '#8a3a34', 0.5).getHexString()}` };
  solid.add(cable([[-0.024, -0.056, 0.079], [-0.01, -0.0535, 0.0885], [0, -0.0545, 0.0895], [0.01, -0.0535, 0.0885], [0.024, -0.056, 0.079]], 0.0036, 8, 5), lip);
  solid.add(cable([[-0.02, -0.0585, 0.08], [0, -0.0615, 0.0885], [0.02, -0.0585, 0.08]], 0.0042, 6, 5), lip);
  const [white, iris] = [{ ...finish.painted('#e4ddd2', 0), roughness: 0.2 }, { ...finish.painted('#2b2521', 0), roughness: 0.15 }];
  for (const side of [-1, 1]) {
    const x = side * 0.03;
    const ball = (r: number, flat = 1) => turned([[-r, 0], [-r * 0.7, r * 0.7], [0, r], [r * 0.7, r * 0.7], [r, 0]], 7).scale(1, flat, 1);
    solid.add(ball(0.0125, 0.72).translate(x, 0.01, 0.0715), white).add(ball(0.0062).translate(x, 0.0102, 0.0795), iris);
    // The upper lid and the brow.
    solid.add(cable([[x - 0.0145, 0.0115, 0.0765], [x, 0.0195, 0.0825], [x + 0.0145, 0.0115, 0.0765]], 0.0036, 6, 5), flesh);
    solid.add(cable([[side * 0.013, 0.0325, 0.091], [side * 0.032, 0.0375, 0.0865], [side * 0.05, 0.031, 0.073]], 0.0042, 6, 5), locks);
    solid.add(limb([[side * 0.076, -0.024, -0.002, 0.007, 0.009], [side * 0.082, 0, -0.006, 0.007, 0.016], [side * 0.083, 0.024, -0.012, 0.006, 0.016]], { sides: 7 }), flesh);
  }
  solid.add(limb([[0, -0.17, -0.028, 0.062, 0.06], [0, -0.11, -0.018, 0.054, 0.056], [0, -0.05, -0.012, 0.055, 0.06]], { sides: 12, ends: [0, 0] }), flesh);

  /** A shell over the skull, down to `edge` at every angle from the front. */
  const shell = (more: number, edge: (around: number) => number, high = 1) => sewn(skin((u, v, out) => {
    const b = v * Math.PI * 2 + Math.PI;
    const down = Math.acos(edge(Math.abs(Math.atan2(Math.sin(b), Math.cos(b)))));
    const a = Math.PI - u * down;
    face(Math.sin(a) * Math.sin(b), -Math.cos(a), Math.sin(a) * Math.cos(b), out).multiplyScalar(more);
    out.y = out.y * high;
  }, 6, 16), 7, 17);
  // Hair: high on the forehead, in front of the ears and down the neck.
  solid.add(shell(1.07, (around) => 0.62 - 0.6 * step(0.6, 1.25, around) - 0.5 * step(1.7, 2.3, around)), locks);
  if (long) solid.add(limb([[0, 0.01, -0.112, 0.03, 0.02], [0, -0.05, -0.14, 0.034, 0.028], [0, -0.14, -0.13, 0.024, 0.02], [0, -0.2, -0.125, 0.01, 0.009]], { sides: 9 }), locks);
  if (helmet) {
    const plastic = { ...finish.painted(helmet, 0.12), roughness: 0.32 };
    const edge = (around: number): number => 0.36 - 0.1 * step(0.8, 2.6, around);
    solid.add(shell(1.34, edge, 0.95).translate(0, -0.005, 0), plastic);
    // The brim, longest over the eyes, and the ridge along the top.
    solid.add(sewn(skin((u, v, out) => {
      const b = v * Math.PI * 2 + Math.PI;
      const around = Math.abs(Math.atan2(Math.sin(b), Math.cos(b)));
      const a = Math.acos(-edge(around));
      face(Math.sin(a) * Math.sin(b), -Math.cos(a), Math.sin(a) * Math.cos(b), out).multiplyScalar(1.34);
      const wide = 0.01 + 0.032 * (1 - step(0.5, 1.5, around));
      const turnedIn = [0, 1, 1, 0][Math.round(u * 3)]!;
      out.set(out.x + Math.sin(b) * wide * turnedIn, out.y * 0.95 - 0.005 - (u > 0.5 ? 0.007 : 0) - 0.006 * turnedIn, out.z + Math.cos(b) * wide * turnedIn);
    }, 3, 20), 4, 21), plastic);
    solid.add(limb([[0, 0.104, 0.087, 0.012, 0.007], [0, 0.136, 0.045, 0.016, 0.008], [0, 0.145, -0.005, 0.017, 0.008], [0, 0.135, -0.056, 0.016, 0.008], [0, 0.1, -0.1, 0.012, 0.007]], { sides: 7, front: [0, 1, 0.01] }), plastic);
    // Ear defenders, folded up against the shell, and the strap under the chin.
    for (const side of [-1, 1]) solid.add(limb([[side * 0.092, 0.005, -0.01, 0.033, 0.026], [side * 0.116, 0.005, -0.01, 0.03, 0.024]], { sides: 9, rings: 1, ends: [0.3, 0.4], front: [0, 1, 0] }), cloth('#23282b', 0.1));
    solid.add(cable([[-0.084, 0, 0.012], [-0.066, -0.078, 0.024], [0, -0.124, 0.045], [0.066, -0.078, 0.024], [0.084, 0, 0.012]], 0.0035, 10, 3), cloth('#23282b', 0));
  } else if (cap) {
    const knit = cloth(cap, 0.1);
    solid.add(shell(1.15, (around) => 0.42 - 0.42 * step(1.2, 2.4, around), 1.06), knit);
    const roll = Array.from({ length: 17 }, (_, i): Point => {
      const b = (i / 16) * Math.PI * 2;
      const around = Math.abs(Math.atan2(Math.sin(b), Math.cos(b)));
      const edge = 0.45 - 0.42 * step(1.2, 2.4, around);
      const wide = Math.sqrt(1 - edge * edge);
      return [Math.sin(b) * 0.09 * wide, edge * 0.144, Math.cos(b) * (Math.cos(b) > 0 ? 0.107 : 0.118) * wide];
    });
    solid.add(cable(roll, 0.015, 32, 7), knit);
  }
  return solid.build();
}

/** A hand that hangs down from the wrist at the origin, half closed. Its palm is towards -x for the left one. */
function hand(side: number, colour: Finish): BufferGeometry {
  const solid = new Solid().add(limb([[0, 0.02, 0, 0.022, 0.03], [0, -0.03, 0.002, 0.018, 0.042], [-side * 0.003, -0.085, 0.002, 0.016, 0.043]], { sides: 9, rings: 1 }), colour);
  [0.033, 0.012, -0.01, -0.031].forEach((z, i) => {
    const long = [0.9, 1, 0.95, 0.78][i]!;
    solid.add(limb([[-side * 0.003, -0.085, z, 0.0115], [-side * 0.011, -0.085 - 0.038 * long, z, 0.011], [-side * 0.034, -0.085 - 0.066 * long, z * 0.95, 0.0095]], { sides: 4, rings: 1, ends: [0, 1] }), colour);
  });
  return solid.add(limb([[0, -0.02, 0.03, 0.016], [-side * 0.008, -0.055, 0.056, 0.0135], [-side * 0.02, -0.088, 0.062, 0.011]], { sides: 5, rings: 1, front: [1, 0, 0] }), colour).build();
}

const DOWN = new Vector3(0, -1, 0);
/** Someone seen from close by: a face, hands, folds in the clothes and laced boots. */
export function person(look: Look, pose: Pose = {}): BufferGeometry {
  const { jacket, trousers = '#27313c', bands = false, gloves = '#3a3b36', skin: tone = '#c49172' } = look;
  const { lean = 0, turn = 0, nod = 0, sits = false, holds } = pose;
  const solid = new Solid();
  const [coat, legs, dark] = [cloth(jacket), cloth(trousers, 0.3), cloth('#1d2326', 0.1)];
  /** The body bends from the hips and up. */
  const bent = (y: number): number => lean * Math.max(0, (y - 0.95) / 0.5) ** 1.25;

  const body: Cut[] = ([
    [0.83, 0, 0.184, 0.134], [0.95, 0.002, 0.176, 0.126], [1.06, 0.004, 0.166, 0.118], [1.2, 0.006, 0.18, 0.126],
    [1.34, 0, 0.19, 0.126], [1.425, -0.008, 0.176, 0.108], [1.485, -0.014, 0.112, 0.086], [1.525, -0.014, 0.076, 0.074],
  ] as const).map(([y, z, wide, deep]) => [0, y, z + bent(y), wide, deep]);
  const folds = (along: number, angle: number): number => 1 + 0.016 * Math.sin(angle * 4 + along * 2.3) * Math.sin(along * 5.2) + 0.012 * Math.sin(angle * 7 - along * 3.1);
  solid.add(limb(body, { sides: 14, rings: 2, ends: [0, 0.1], bulge: folds }), coat);
  /** A strip of the same surface, a little further out. */
  const band = (cuts: readonly Cut[], from: number, to: number, material: Finish, sides: number, bulge?: typeof folds, more = 0.004) => {
    const strip = [from, (from + to) / 2, to].map((at): Cut => {
      const [x, y, z, wide, deep] = cutAt(cuts, at);
      return [x, y, z, wide + more, deep + more];
    });
    solid.add(limb(strip, { sides, rings: 1, ends: [0, 0], ...(bulge && { bulge: (along: number, angle: number) => bulge(from + ((to - from) * along) / 2, angle) }) }), material);
  };
  band(body, 0, 0.32, coat, 14, folds, 0.006);
  if (bands) {
    band(body, 1.4, 1.75, reflective, 14, folds);
    band(body, 2.8, 3.1, reflective, 14, folds);
    for (const side of [-1, 1]) solid.add(limb([[side * 0.1, 1.27, 0.118 + bent(1.27), 0.021, 0.006], [side * 0.103, 1.36, 0.112 + bent(1.36), 0.021, 0.006], [side * 0.1, 1.44, 0.07 + bent(1.44), 0.021, 0.008]], { sides: 6, rings: 2, front: [0, 0.3, 1] }), reflective);
  }
  // Zip, pocket flaps and a collar that stands up.
  const front = (y: number): number => {
    let at = 0;
    while (at < 7 && cutAt(body, at)[1] < y) at += 0.05;
    const [, , z, , deep] = cutAt(body, at);
    return z + deep * 1.01;
  };
  const zip = [0.84, 0.95, 1.06, 1.18, 1.3, 1.4, 1.46].map((y): Point => [0, y, front(y) + 0.001]);
  solid.add(cable(zip, 0.0045, 12, 3), dark);
  for (const side of [-1, 1]) {
    solid.add(bar(0.095, 0.03, 0.014).rotateY(side * 0.5).translate(side * 0.085, 0.985, front(0.985) - 0.012), coat);
    solid.add(bar(0.095, 0.1, 0.01).rotateY(side * 0.5).translate(side * 0.085, 0.925, front(0.925) - 0.016), coat);
  }
  const collar = limb([[0, 1.48, -0.012 + bent(1.48), 0.09, 0.084], [0, 1.52, -0.012 + bent(1.52), 0.078, 0.078], [0, 1.555, -0.016 + bent(1.55), 0.082, 0.082]], { sides: 12, rings: 1, ends: [0, 0], bulge: (_, angle) => 1 - 0.1 * Math.max(0, Math.cos(angle)) ** 8 });
  const lining = collar.clone().scale(0.96, 1, 0.96);
  lining.setIndex([...lining.index!.array].reverse());
  solid.add(collar, coat).add(lining, dark);

  const glove = gloves ? { ...cloth(gloves, 0.3), roughness: 0.85 } : { ...finish.painted(tone, 0), roughness: 0.6 };
  const palms = [-1, 1].map((side): Vector3 => {
    const [elbow, wrist] = (side === 1 ? pose.left : pose.right) ?? HANGING(side);
    const shoulder: Point = [side * SHOULDER[0], SHOULDER[1], -0.008 + bent(SHOULDER[1])];
    const [a, e, w] = [shoulder, elbow, wrist].map((p) => new Vector3(...p)) as [Vector3, Vector3, Vector3];
    const part = (from: Vector3, to: Vector3, t: number, wide: number, deep = wide): Cut => [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t, wide, deep];
    const sleeve: Cut[] = [[side * 0.125, 1.43, -0.012 + bent(1.43), 0.05, 0.062], [a.x + (e.x - a.x) * 0.14, a.y + (e.y - a.y) * 0.14 - 0.012, a.z + (e.z - a.z) * 0.14, 0.061, 0.067], part(a, e, 0.66, 0.056, 0.06), part(a, e, 1, 0.053, 0.057), part(e, w, 0.35, 0.052, 0.054), part(e, w, 0.78, 0.043, 0.045), part(e, w, 0.96, 0.042, 0.044)];
    // Measured from a side that the arm never points along.
    const beside: Point = Math.abs(w.x - a.x) > 0.2 && Math.abs(w.z - a.z) < 0.1 ? [0, 0, 1] : [1, 0, 0.02];
    const creased = (along: number, angle: number): number => 1 + 0.05 * Math.exp(-((along - 3) ** 2) * 1.4) * Math.sin(along * 13 + Math.cos(angle) * 1.5) + 0.02 * Math.sin(along * 7 + angle * 3);
    solid.add(limb(sleeve, { sides: 10, rings: 2, ends: [0.8, 0], front: beside, bulge: creased }), coat);
    const way = w.clone().sub(e).normalize();
    const cuff = [0.86, 0.93, 0.985].map((t): Cut => part(e, w, t, 0.0455, 0.047));
    solid.add(limb(cuff, { sides: 9, rings: 1, ends: [0, 0.35], front: beside }), dark);
    if (bands) solid.add(limb([part(e, w, 0.3, 0.0565, 0.0585), part(e, w, 0.5, 0.055, 0.057)], { sides: 10, rings: 1, ends: [0, 0], front: beside }), reflective);
    const turnTo = new Quaternion().setFromUnitVectors(DOWN, way);
    solid.join(hand(side, glove).applyQuaternion(turnTo).translate(w.x + way.x * 0.02, w.y + way.y * 0.02, w.z + way.z * 0.02));
    return w.clone().addScaledVector(way, 0.1);
  });
  if (holds === 'clipboard') {
    const [x, y, z] = [0, (palms[0]!.y + palms[1]!.y) / 2 + 0.035, Math.max(palms[0]!.z, palms[1]!.z) + 0.03];
    const put = (g: BufferGeometry) => g.rotateX(0.55).translate(x, y, z);
    solid.add(put(box(0.23, 0.012, 0.31, 0.004)), finish.painted('#5a3d26', 0.2)).add(put(bar(0.2, 0.003, 0.27).translate(0, 0.008, 0.01)), finish.painted('#eeece4', 0)).add(put(bar(0.08, 0.014, 0.025).translate(0, 0.012, -0.135)), finish.steel);
    for (let i = 0; i < 6; i += 1) solid.add(put(bar(i % 3 === 2 ? 0.09 : 0.15, 0.001, 0.006).translate(i % 3 === 2 ? -0.03 : 0, 0.0105, -0.08 + i * 0.033)), finish.painted('#6d7478', 0));
  } else if (holds === 'radio') {
    const { x, y, z } = palms[0]!;
    solid.add(box(0.05, 0.13, 0.034, 0.008).translate(x, y + 0.03, z), finish.painted('#1f2426', 0.1)).add(rod([x - 0.015, y + 0.09, z], [x - 0.015, y + 0.21, z], 0.005, 6), finish.rubber);
  }

  if (!sits) {
    for (const side of [-1, 1]) {
      // The weight is on the right leg, and the left foot stands a little out and ahead.
      const [out, ahead] = side === 1 ? [0.145, 0.07] : [-0.1, -0.02];
      const way = side === 1 ? 0.32 : -0.14;
      const leg: Cut[] = [
        [side * 0.078, 0.9, 0, 0.082, 0.1], [side * 0.088, 0.78, 0.004, 0.086, 0.1], [side * 0.09 + (out - side * 0.09) * 0.45, 0.5, 0.022 + ahead * 0.6, 0.066, 0.072],
        [out, 0.34, ahead * 0.85, 0.064, 0.074], [out, 0.18, ahead * 0.85 - 0.012, 0.064, 0.07], [out, 0.1, ahead * 0.85 - 0.008, 0.07, 0.078],
      ];
      const gathered = (along: number, angle: number): number => 1 + 0.03 * Math.exp(-((along - 2) ** 2) * 2) * Math.sin(along * 16 + Math.cos(angle)) + 0.045 * step(3.6, 5, along) * Math.sin(along * 11 + Math.cos(angle) * 1.2) + 0.014 * Math.sin(angle * 3 + along * 4);
      solid.add(limb(leg, { sides: 11, rings: 2, ends: [0.5, 0.12], bulge: gathered }), legs);
      if (bands) {
        band(leg, 3.1, 3.4, reflective, 11, gathered);
        band(leg, 3.75, 4.05, reflective, 11, gathered);
      }
      // A pad on the knee, and a pocket on the thigh.
      const [kx, ky, kz] = cutAt(leg, 2);
      solid.add(limb([[kx, ky + 0.085, kz + 0.056, 0.042, 0.02], [kx, ky, kz + 0.06, 0.047, 0.02], [kx, ky - 0.085, kz + 0.056, 0.04, 0.02]], { sides: 7, rings: 1, ends: [0.4, 0.4] }), cloth('#1b2228', 0.3));
      const [px, py, pz, wide] = cutAt(leg, 1.25);
      solid.add(bar(0.022, 0.15, 0.1).translate(px + side * wide * 0.98, py, pz), legs);
      const foot = (g: BufferGeometry) => g.rotateY(way).translate(out, 0, ahead * 0.85);
      const leather = { ...finish.painted('#2b2019', 0.35), roughness: 0.6 };
      solid.add(foot(limb([[0, 0.066, -0.07, 0.04, 0.046], [0, 0.072, 0, 0.043, 0.055], [0, 0.056, 0.08, 0.048, 0.04], [0, 0.046, 0.15, 0.047, 0.032]], { sides: 9, rings: 1, ends: [0.5, 0.9], front: [0, 1, 0] })), leather);
      solid.add(foot(limb([[0, 0.013, -0.075, 0.043, 0.014], [0, 0.013, 0.04, 0.045, 0.014], [0, 0.013, 0.15, 0.05, 0.014]], { sides: 9, rings: 1, ends: [2, 2.6], front: [0, 1, 0] })), sole);
      for (let i = 0; i < 3; i += 1) solid.add(foot(cable([[-0.026, 0.101 - i * 0.012, 0.045 + i * 0.022], [0, 0.113 - i * 0.012, 0.047 + i * 0.022], [0.026, 0.101 - i * 0.012, 0.045 + i * 0.022]], 0.003, 4, 4)), cloth('#8d8570', 0));
    }
  }
  const skull = head(look).rotateX((nod * Math.PI) / 180).rotateY((turn * Math.PI) / 180).translate(0, 1.655 - lean * 0.15, 0.012 + bent(1.66));
  return solid.join(skull).build();
}

/** The head, arms and body of someone far away. Their legs are `leg`. */
export function torso(jacket: string, helmet = '#e8e6de', raised = false): BufferGeometry {
  const coat = cloth(jacket, 0.15);
  const flesh: Finish = { ...finish.painted('#b98a6c', 0.05), roughness: 0.8 };
  const solid = new Solid()
    .add(turned([[0.82, 0.165], [1.05, 0.165], [1.32, 0.2], [1.43, 0.16], [1.5, 0.07], [1.5, 0]], 9).scale(1, 1, 0.66), coat)
    .add(turned([[1.08, 0.172], [1.14, 0.178]], 9).scale(1.01, 1, 0.68), finish.painted('#d9dccb', 0))
    .add(turned([[1.48, 0.055], [1.54, 0.058], [1.58, 0.078], [1.67, 0.088], [1.74, 0.07], [1.77, 0]], 8).translate(0, 0, 0.01), flesh)
    .add(turned([[1.685, 0.125], [1.7, 0.102], [1.77, 0.086], [1.81, 0.04], [1.815, 0]], 9).scale(0.95, 1, 1.12), finish.painted(helmet, 0.1));
  for (const side of [-1, 1]) {
    const up = raised && side === 1;
    const elbow: Point = [side * (up ? 0.35 : 0.27), up ? 1.52 : 1.13, 0];
    const wrist: Point = [side * (up ? 0.33 : 0.25), up ? 1.84 : 0.9, up ? 0.1 : 0.13];
    solid.add(rod([side * 0.185, 1.42, 0], elbow, 0.055, 6), coat).add(rod(elbow, wrist, 0.043, 6), coat).add(turned([[-0.06, 0], [0, 0.04], [0.06, 0]], 5).translate(...wrist), flesh);
  }
  return solid.build();
}
/** One leg, hanging from the hip at the origin. */
export const leg = (): BufferGeometry => new Solid().add(turned([[-0.79, 0.055], [-0.4, 0.062], [0, 0.09]], 7), cloth('#27313c', 0.2)).add(bar(0.1, 0.09, 0.26).translate(0, -0.795, 0.05), finish.rubber).build();

/** In place of a helmet. */
export const HAIR = '#33241a';
/** Someone far away who stands still. */
export const standing = (jacket: string, raised = false, helmet?: string): BufferGeometry => mergeGeometries([torso(jacket, helmet, raised), leg().translate(-0.1, 0.84, 0), leg().translate(0.1, 0.84, 0)]);
