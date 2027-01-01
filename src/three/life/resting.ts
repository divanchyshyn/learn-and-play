import { Color } from 'three';
import type { BufferGeometry } from 'three';
import { cable, rod, skin, turned } from '../shapes';
import type { Point } from '../shapes';
import { finish, Solid } from '../solid';
import type { Finish } from '../solid';
import { blotches, mix, step } from './fish';
import { limb } from './limb';

/** A cat and a gull that sit still, for where the player comes close. They stand on y = 0 and look along +z. */

/** A ginger cat, 46 cm tall where it sits, with its tail around its feet. */
export function cat(): BufferGeometry {
  const solid = new Solid();
  const fur: Finish = { ...finish.painted('#b9682c', 0), roughness: 1 };
  const [ginger, dark, pale] = [new Color('#b9682c'), new Color('#7d3c16'), new Color('#ecdcc4')];
  const soft = (x: number, y: number, z: number): number => blotches(x * 130, y * 130 + z * 90) * 0.16;
  /** Stripes across the back and sides, and a pale chest. */
  const coat = (x: number, y: number, z: number): Color => {
    const stripe = step(0.25, 0.55, Math.sin(y * 105 + z * 62 + Math.sin(x * 40) * 0.9 + blotches(x * 22, y * 22) * 2.2)) * step(0.1, 0.02, z);
    const chest = step(0.055, 0.095, z + (y - 0.2) * 0.12) * step(0.05, 0.028, Math.abs(x)) * step(0.33, 0.26, y);
    return mix(mix(mix(ginger, dark, stripe * 0.9), pale, chest), dark, soft(x, y, z));
  };
  const up = { front: [0, 0, 1] as Point };
  // Body: haunches on the ground, and a chest that is held high.
  solid.add(limb([[0, 0.035, -0.075, 0.085, 0.085], [0, 0.085, -0.07, 0.098, 0.105], [0, 0.155, -0.045, 0.084, 0.096], [0, 0.225, -0.012, 0.066, 0.078], [0, 0.285, 0.012, 0.054, 0.062], [0, 0.335, 0.026, 0.045, 0.048]], { sides: 18, rings: 3, ends: [0.3, 0.4], ...up, bulge: (along, angle) => 1 + 0.012 * Math.sin(angle * 9 + along * 7) }), fur, coat);
  for (const side of [-1, 1]) {
    // Thighs, with the hind paws in front of them.
    solid.add(limb([[side * 0.07, 0.125, -0.07, 0.034, 0.055], [side * 0.088, 0.085, -0.035, 0.04, 0.07], [side * 0.088, 0.045, 0.005, 0.034, 0.05]], { sides: 12, rings: 3, ...up }), fur, coat);
    solid.add(limb([[side * 0.09, 0.02, -0.01, 0.022, 0.02], [side * 0.092, 0.018, 0.045, 0.021, 0.018], [side * 0.092, 0.016, 0.075, 0.022, 0.016]], { sides: 9, rings: 2, front: [0, 1, 0] }), fur, (x, y, z) => mix(coat(x, y, z), pale, step(0.035, 0.065, z)));
    // Forelegs, straight down from the chest, with white feet.
    const sock = (x: number, y: number, z: number): Color => mix(coat(x, y, z), pale, step(0.065, 0.045, y));
    solid.add(limb([[side * 0.036, 0.24, 0.035, 0.03, 0.036], [side * 0.036, 0.16, 0.06, 0.022, 0.026], [side * 0.034, 0.08, 0.068, 0.0175, 0.019], [side * 0.034, 0.025, 0.07, 0.018, 0.019]], { sides: 10, rings: 3, ...up }), fur, sock);
    solid.add(limb([[side * 0.034, 0.018, 0.066, 0.02, 0.017], [side * 0.035, 0.016, 0.098, 0.022, 0.015]], { sides: 10, rings: 2, front: [0, 1, 0] }), fur, sock);
    for (const dx of [-0.007, 0.007]) solid.add(rod([side * 0.035 + dx, 0.008, 0.1125], [side * 0.035 + dx, 0.022, 0.1085], 0.0012, 3), finish.painted('#8a6a4c', 0));
  }
  // The tail, ringed and dark at its tip.
  solid.add(limb([[0.02, 0.03, -0.15, 0.019], [0.1, 0.022, -0.148, 0.02], [0.155, 0.021, -0.085, 0.02], [0.162, 0.02, 0, 0.019], [0.135, 0.02, 0.075, 0.018], [0.075, 0.019, 0.125, 0.016], [0.015, 0.018, 0.142, 0.011]], { sides: 8, rings: 3, front: [0, 1, 0] }), fur,
    (x, y, z) => mix(mix(ginger, dark, step(0.2, 0.7, Math.sin(Math.atan2(z, x - 0.03) * 11)) * 0.75), dark, step(0.05, 0.02, x) * step(0.1, 0.13, z) + soft(x, y, z)));

  // The head, turned a little to the side.
  const head = new Solid();
  const face = (x: number, y: number, z: number): Color => {
    const brow = step(0.35, 0.8, Math.cos(x * 290)) * step(0.018, 0.032, y) * step(0.045, 0.025, Math.abs(x));
    const cheek = step(0.3, 0.8, Math.sin(y * 260 + Math.abs(x) * 90)) * step(0.026, 0.04, Math.abs(x)) * step(0.016, 0, y);
    const muzzle = step(-0.002, -0.014, y) * step(0.034, 0.02, Math.abs(x)) * step(0.025, 0.045, z);
    return mix(mix(mix(ginger, dark, Math.max(brow, cheek) * 0.7), pale, muzzle), dark, soft(x, y, z));
  };
  head.add(limb([[0, 0.002, -0.05, 0.04, 0.038], [0, 0.006, -0.018, 0.056, 0.049], [0, 0.002, 0.018, 0.053, 0.044], [0, -0.006, 0.042, 0.034, 0.031]], { sides: 18, rings: 3, ends: [0.9, 0.5], front: [0, 1, 0] }), fur, face);
  for (const side of [-1, 1]) {
    head.add(limb([[side * 0.011, -0.016, 0.045, 0.016, 0.014], [side * 0.011, -0.017, 0.058, 0.0145, 0.012]], { sides: 9, rings: 2, front: [0, 1, 0] }), fur, () => pale);
    // Ears: a thin cone, open and pink in front.
    const ear = (wide: number, high: number, deep: number) => turned([[0, wide], [high * 0.55, wide * 0.62], [high, 0]], 9).scale(1, 1, deep).rotateX(-0.12).rotateZ(-side * 0.3);
    head.add(ear(0.027, 0.046, 0.5).translate(side * 0.033, 0.036, -0.008), fur, (x, y, z) => mix(ginger, dark, 0.35 + soft(x, y, z)));
    head.add(ear(0.019, 0.036, 0.35).translate(side * 0.033, 0.037, 0.0005), { ...fur, colour: '#cf9a82' });
    // Eyes: amber, with a dark rim and a narrow pupil.
    const eye = (r: number, flat: number) => turned([[-r, 0], [-r * 0.7, r * 0.7], [0, r], [r * 0.7, r * 0.7], [r, 0]], 12).scale(1, flat, 0.6).rotateZ(side * 0.25);
    const at = [side * 0.0225, 0.008] as const;
    head.add(eye(0.0125, 0.86).translate(...at, 0.0475), finish.painted('#2a170c', 0)).add(eye(0.0108, 0.8).translate(...at, 0.0497), { ...finish.painted('#c9a03a', 0), roughness: 0.08 });
    head.add(turned([[-0.0075, 0], [0, 0.0026], [0.0075, 0]], 8).translate(...at, 0.0558), { ...finish.painted('#0d0b0a', 0), roughness: 0.05 });
    for (const [i, lift] of [[0, 0.008], [1, 0], [2, -0.009]] as const) head.add(cable([[side * 0.018, -0.014 - i * 0.003, 0.062], [side * 0.05, -0.01 + lift, 0.066], [side * 0.082, -0.016 + lift * 2, 0.052]], 0.0006, 5, 3), finish.painted('#f3eee4', 0));
  }
  head.add(limb([[0, -0.0015, 0.0635, 0.0075, 0.003], [0, -0.0085, 0.069, 0.004, 0.003]], { sides: 8, rings: 1, front: [0, 0.4, 1] }), { ...fur, colour: '#b0605a', roughness: 0.5 });
  head.add(cable([[-0.016, -0.0225, 0.0655], [-0.007, -0.0275, 0.0685], [0, -0.0185, 0.0705], [0.007, -0.0275, 0.0685], [0.016, -0.0225, 0.0655]], 0.0012, 10, 3), finish.painted('#4a2415', 0));
  return solid.join(head.build().scale(1.2, 1.2, 1.2).rotateX(0.06).rotateY(0.3).translate(0, 0.395, 0.052)).build();
}

/** A herring gull on both feet, with its wings folded. */
export function gull(): BufferGeometry {
  const solid = new Solid();
  const feathers: Finish = { ...finish.painted('#eceae3', 0), roughness: 0.9 };
  const [white, grey, black] = [new Color('#eceae3'), new Color('#8f9aa1'), new Color('#1c2023')];
  const shade = (x: number, y: number, z: number): Color => mix(white, '#a9acac', blotches(x * 70, y * 70 + z * 40) * 0.25);
  solid.add(limb([[0, 0.255, -0.2, 0.02, 0.03], [0, 0.245, -0.12, 0.052, 0.06], [0, 0.24, -0.01, 0.082, 0.082], [0, 0.26, 0.065, 0.074, 0.073], [0, 0.305, 0.108, 0.055, 0.053], [0, 0.355, 0.126, 0.042, 0.04], [0, 0.4, 0.136, 0.041, 0.038], [0, 0.42, 0.143, 0.039, 0.037]], { sides: 14, rings: 2, ends: [0.3, 0.9], front: [1, 0, 0] }), feathers, shade);
  // The tail, and wings with long black tips that cross above it.
  solid.add(limb([[0, 0.258, -0.18, 0.034, 0.012], [0, 0.25, -0.27, 0.044, 0.006]], { sides: 8, rings: 2, front: [0, 1, 0] }), feathers, shade);
  for (const side of [-1, 1]) {
    solid.add(limb([[side * 0.055, 0.285, 0.085, 0.022, 0.045], [side * 0.082, 0.275, 0.03, 0.018, 0.068], [side * 0.082, 0.268, -0.07, 0.016, 0.06], [side * 0.056, 0.268, -0.17, 0.011, 0.038], [side * 0.022, 0.272, -0.26, 0.007, 0.02], [side * -0.006, 0.276, -0.34, 0.004, 0.009]], { sides: 9, rings: 4, front: [0, 1, 0] }), feathers, (_, y, z) => {
      const lines = step(0.55, 0.95, Math.sin(z * 150 + y * 120)) * 0.22;
      const edge = step(-0.1, -0.13, z) * step(0.262, 0.245, y) * step(-0.24, -0.2, z);
      return mix(mix(mix(grey, '#5f6a71', lines), white, edge * 0.8), black, step(-0.19, -0.215, z));
    });
    // Legs with a knee, and three toes with a web between them.
    const pink = { ...finish.painted('#cf9a8c', 0.1), roughness: 0.6 };
    const x = side * 0.035;
    solid.add(limb([[x, 0.19, -0.005, 0.02, 0.024], [x, 0.14, 0.004, 0.008, 0.009]], { sides: 8, rings: 2 }), feathers).add(rod([x, 0.15, 0.003], [x, 0.008, 0.012], 0.0062, 6), pink);
    const toes = [-0.5, 0, 0.5].map((turn): Point => [x + Math.sin(turn + side * 0.12) * 0.058, 0.004, 0.012 + Math.cos(turn) * 0.062]);
    for (const toe of toes) solid.add(rod([x, 0.008, 0.01], toe, 0.0042, 5), pink);
    solid.add(skin((u, v, out) => {
      const [a, b] = v < 0.5 ? [toes[0]!, toes[1]!] : [toes[1]!, toes[2]!];
      const t = (v * 2) % 1 + (v === 1 ? 1 : 0);
      const reach = u * (0.92 - 0.25 * Math.sin(t * Math.PI));
      out.set(x + (a[0] + (b[0] - a[0]) * t - x) * reach, 0.007, 0.01 + (a[2] + (b[2] - a[2]) * t - 0.01) * reach);
    }, 2, 8), pink);
    // The eye, yellow with a dark middle.
    const ball = (r: number) => turned([[-r, 0], [-r * 0.7, r * 0.7], [0, r], [r * 0.7, r * 0.7], [r, 0]], 8);
    solid.add(ball(0.0072).translate(side * 0.0335, 0.425, 0.163), finish.painted('#d8c05a', 0)).add(ball(0.0045).translate(side * 0.0365, 0.4255, 0.1645), { ...finish.painted('#0e0d0c', 0), roughness: 0.05 });
  }
  // A strong beak, hooked at the tip, with the red spot below.
  const beak = { ...finish.painted('#dca52f', 0), roughness: 0.4 };
  solid.add(limb([[0, 0.416, 0.172, 0.0125, 0.0115], [0, 0.415, 0.205, 0.009, 0.01], [0, 0.411, 0.229, 0.0065, 0.0085], [0, 0.402, 0.24, 0.0035, 0.004]], { sides: 8, rings: 2, front: [0, 1, 0] }), beak);
  solid.add(limb([[0, 0.405, 0.172, 0.009, 0.006], [0, 0.402, 0.222, 0.005, 0.005]], { sides: 7, rings: 2, front: [0, 1, 0] }), beak, (_, __, z) => (z > 0.205 ? new Color('#b8301c') : new Color(beak.colour)));
  return solid.build();
}
