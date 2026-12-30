import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../maths';
import { CONTAINER, container, finish, placed, QUAY, shed, Solid } from '../three';
import type { Finish } from '../three';
import { bar, cable, rod, skin, turned } from '../three/shapes';
import { simplify } from '../three/simplify';
import { tilingNoise } from '../three/textures';
import { SKERRIES } from './world';

const rock: Finish = { colour: '#77726a', roughness: 0.92, metalness: 0, wear: 0.55 };
const wetRock: Finish = { colour: '#2c2d28', roughness: 0.6, metalness: 0, wear: 0.3 };

const SIZE = 64;
/** A low rock that ice has rounded, dark where the sea reaches. Its shape stays inside `radius`, where boats are stopped. */
export function skerry(radius: number, high: number, seed: string): BufferGeometry {
  const rng = createRng(seed);
  const waves = Array.from({ length: 5 }, (_, i) => ({ times: i + 2, size: rng.next() * 0.09, turn: rng.next() * 6 }));
  const cracks = tilingNoise(SIZE, 5, 4, seed, true);
  const crack = (x: number, z: number): number => {
    const [i, j] = [x, z].map((v) => ((Math.round(v * 3.4) % SIZE) + SIZE) % SIZE) as [number, number];
    return cracks[j * SIZE + i]! - 0.5;
  };
  const lumps = Array.from({ length: 4 }, () => ({ x: (rng.next() - 0.5) * radius, z: (rng.next() - 0.5) * radius, high: 0.3 + rng.next() * 0.5 }));
  const shape = (from: number, to: number) => skin((u, v, out) => {
    const angle = -u * Math.PI * 2;
    // From the edge under the sea to the top.
    const f = from + (to - from) * v;
    const out_ = waves.reduce((sum, { times, size, turn }) => sum - size * (1 + Math.sin(angle * times + turn)) * 0.5, 1);
    const far = radius * 1.12 * out_ * (1 - f);
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const lump = lumps.reduce((sum, one) => sum + one.high * Math.exp(-(((x - one.x) ** 2 + (z - one.z) ** 2) / (radius * 0.35) ** 2)), 0);
    out.set(x, -1.6 + (1.6 + high * (0.72 + 0.4 * lump)) * (1 - (1 - f) ** 2.6) + crack(x, z) * 1.5 * Math.min(1, f * 5), z);
  }, 52, Math.max(4, Math.round((to - from) * 20)));
  return new Solid().add(shape(0, 0.17), wetRock).add(shape(0.17, 1), rock).build();
}

/** Where its lamp is, above the foot. */
export const LAMP = 14.6;
/** An iron lighthouse, white with a red belt. */
export function lighthouse(): BufferGeometry {
  const [white, red, black] = [finish.painted('#e6e2d6', 0.5), finish.painted('#a32c1f', 0.5), finish.painted('#20262a', 0.4)];
  const wide = (y: number): number => 2.5 - y * 0.078;
  const ring = (from: number, to: number) => turned([[from, wide(from)], [to, wide(to)]], 28);
  const solid = new Solid()
    .add(turned([[-1.5, 3.4], [0.35, 3.3], [0.35, 0]], 28), { colour: '#8d8a82', roughness: 0.9, metalness: 0, wear: 0.6 })
    .add(ring(0.3, 5), white).add(ring(5, 8.4), red).add(ring(8.4, 12.7), white)
    .add(turned([[12.6, wide(12.7)], [12.9, 2.5], [13.1, 2.5], [13.1, 0]], 28), black)
    .add(turned([[13.1, 1.15], [13.9, 1.15]], 20), red)
    .add(turned([[13.9, 1.1], [15.5, 1.1]], 10), finish.glass)
    .add(turned([[15.4, 1.4], [15.6, 1.4], [16.6, 0.25], [16.9, 0.2], [17, 0]], 20), red);
  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * Math.PI * 2;
    const [x, z] = [Math.cos(angle) * 2.38, Math.sin(angle) * 2.38];
    solid.add(rod([x, 13.05, z], [x, 14.1, z], 0.035, 5), black);
  }
  for (const y of [13.6, 14.1]) solid.add(turned([[y - 0.03, 2.35], [y - 0.03, 2.42], [y + 0.03, 2.42], [y + 0.03, 2.35]], 28), black);
  for (const y of [3.4, 7, 10.6]) solid.add(bar(0.7, 1, 0.3).translate(0, y, wide(y)), black);
  return solid.add(bar(1.1, 2.1, 0.4).translate(0, 1.4, wide(1.4) - 0.05), black).build();
}

const [LIGHT_ROCK, SEAL_ROCK, FAR_ROCK] = SKERRIES as readonly [(typeof SKERRIES)[number], (typeof SKERRIES)[number], (typeof SKERRIES)[number]];
/** The foot of the lighthouse. */
export const LIGHTHOUSE = [LIGHT_ROCK.x, 3, LIGHT_ROCK.z] as const;

const rust = (colour: string): Finish => ({ colour, roughness: 0.95, metalness: 0.1, wear: 0.9 });
const [HULL_RUST, DEEP_RUST, OLD_WHITE] = [rust('#6d3a22'), rust('#3f2519'), { ...rust('#8d918e'), wear: 0.6 }];
const HOLD: Finish = { colour: '#0d0c0b', roughness: 1, metalness: 0, wear: 0 };

/** Half of its length, and how high its sides are. */
const SHIP = { half: 15, high: 5.6, wide: 4.1 } as const;
/** An old coaster: a rusty hull with a hole in it, the wheelhouse at the back, and a mast that is about to fall. The bow is at +x and the keel at y = 0. */
export function wreck(): BufferGeometry {
  const { half, high, wide } = SHIP;
  /** Where the side is, from the stern at u = 0 to the stem at 1. */
  const side = (u: number, v: number): readonly [x: number, y: number, z: number] => {
    const bow = Math.max(0, (u - 0.62) / 0.38);
    const stern = Math.max(0, (0.18 - u) / 0.18);
    const full = Math.max(0.01, 1 - bow ** 2.2) * (1 - 0.35 * stern ** 2);
    const sheer = high + 1.7 * bow ** 2 + 0.5 * stern ** 2;
    return [-half + u * half * 2 + bow ** 3 * v * 1.6, sheer * v, wide * full * Math.min(1, v * 2.6 + 0.12) ** (0.5 + bow * 0.7)];
  };
  const solid = new Solid();
  for (const way of [1, -1]) {
    const band = (low: number, up: number, paint: Finish) => solid.add(skin((u, v, out) => {
      const [x, y, z] = side(u, low + (up - low) * (way > 0 ? v : 1 - v));
      // Plates that are dented between the frames.
      out.set(x, y, way * Math.max(0, z - 0.07 * Math.sin(u * 64) ** 2));
    }, 72, 5), paint);
    band(0, 0.42, DEEP_RUST);
    band(0.42, 0.86, HULL_RUST);
    band(0.86, 1, rust('#34434a'));
    // The inside of the bulwark, above the deck.
    solid.add(skin((u, v, out) => {
      const [x, y, z] = side(u, 0.82 + 0.18 * (way > 0 ? 1 - v : v));
      out.set(x, y, way * Math.max(0, z - 0.12));
    }, 48, 1), DEEP_RUST);
    solid.add(rod([-half + 0.4, high * 1.06, way * wide * 0.66], [-half + 5, high, way * wide * 0.99], 0.09, 5), DEEP_RUST);
  }
  // The flat stern.
  solid.add(skin((u, v, out) => {
    const [x, y, z] = side(0, v);
    out.set(x, y, (2 * u - 1) * z);
  }, 6, 6), HULL_RUST);
  solid.add(skin((u, v, out) => {
    const [x, y, z] = side(0.01 + u * 0.97, 0.82);
    out.set(x, y, (1 - 2 * v) * Math.max(0, z - 0.05));
  }, 40, 2), rust('#4d3a2c'));
  // The hold is open, and there is a hole in the side.
  solid.add(bar(9.4, 0.9, 4.6).translate(1.6, high * 0.82 + 0.4, 0), DEEP_RUST).add(bar(8.8, 0.06, 4).translate(1.6, high * 0.82 + 0.88, 0), HOLD);
  for (let i = 0; i < 4; i += 1) solid.add(bar(0.2, 0.22, 4.4).translate(-1.6 + i * 2.1, high * 0.82 + 0.92, 0), HULL_RUST);
  for (const way of [1, -1]) {
    solid.add(skin((u, v, out) => {
      const turn = u * Math.PI * 2 * way;
      const far = (1 - v) * (1 + 0.22 * Math.sin(u * 19) + 0.14 * Math.sin(u * 44));
      const [x, y, z] = side(0.69 + Math.cos(turn) * far * 0.055, 0.52 + Math.sin(turn) * far * 0.2);
      out.set(x, y, way * (z + 0.03));
    }, 26, 2), HOLD);
  }
  // The wheelhouse.
  const [back, deck] = [-10.4, high * 0.82];
  solid.add(bar(5, 2.4, 5.6).translate(back, deck + 1.2, 0), OLD_WHITE).add(bar(3.6, 2.2, 4.6).translate(back + 0.3, deck + 3.5, 0), OLD_WHITE).add(bar(4.3, 0.16, 5.4).translate(back + 0.3, deck + 4.65, 0), HULL_RUST);
  for (const z of [-1.5, -0.5, 0.5, 1.5]) solid.add(bar(0.06, 0.85, 0.78).translate(back + 2.12, deck + 3.8, z), HOLD);
  for (const way of [1, -1]) for (const x of [-0.8, 0.3, 1.4]) solid.add(bar(0.7, 0.8, 0.06).translate(back + x, deck + 3.8, way * 2.31), HOLD).add(turned([[-0.03, 0], [-0.03, 0.26], [0.03, 0.26], [0.03, 0]], 10).rotateX(Math.PI / 2).translate(back + x - 0.6, deck + 1.4, way * 2.82), HOLD);
  solid.add(turned([[0, 0.75], [2.6, 0.68], [2.6, 0]], 14).rotateZ(0.12).translate(back - 1.3, deck + 4.6, 0), HULL_RUST);
  // The mast with its boom, and a wire that hangs.
  solid.add(rod([8, deck, 0], [6.7, deck + 8.4, 0.5], 0.17, 8), HULL_RUST).add(rod([7.9, deck + 1.4, 0], [1.4, deck + 4.2, 1.7], 0.11, 6), HULL_RUST);
  solid.add(cable([[6.8, deck + 8, 0.45], [3.6, deck + 5, 1.2], [1.5, deck + 4.2, 1.65]], 0.035, 10, 4), DEEP_RUST).add(cable([[6.8, deck + 8, 0.45], [10.6, deck + 3.6, 0.1], [14.6, deck + 2.5, 0]], 0.035, 10, 4), DEEP_RUST);
  return solid.build();
}

/** The deck of the barge above the sea. */
const FREEBOARD = 1.15;
/** A flat steel barge with two containers on it. x is forwards, and the sea is at y = 0. */
export function barge(): BufferGeometry {
  const [side, belt, deck] = [finish.painted('#3a4b45', 0.9), finish.painted('#151a1c', 0.6), finish.painted('#5d5a52', 0.9)];
  const [long, wide] = [8, 3];
  const solid = new Solid();
  // The ends slope up out of the water.
  solid.add(skin((u, v, out) => {
    const round = [[-long, FREEBOARD], [-long, 0.35], [-long + 1.7, -1.1], [long - 1.7, -1.1], [long, 0.35], [long, FREEBOARD]] as const;
    const i = Math.round(u * (round.length - 1));
    out.set(round[i]![0], round[i]![1], (1 - 2 * v) * wide);
  }, 5, 1), side);
  for (const way of [1, -1]) {
    solid.add(bar(long * 2 - 0.02, FREEBOARD - 0.35, 0.06).translate(0, (FREEBOARD + 0.35) / 2, way * (wide - 0.03)), side);
    solid.add(bar(long * 2 - 1.6, 1.2, 0.06).translate(0, -0.25, way * (wide - 0.03)), side);
    solid.add(rod([-long, FREEBOARD - 0.12, way * (wide + 0.02)], [long, FREEBOARD - 0.12, way * (wide + 0.02)], 0.11, 6), belt);
    for (const x of [-long + 0.9, long - 0.9]) solid.add(turned([[0, 0.17], [0.42, 0.17], [0.44, 0.26], [0.52, 0.26], [0.52, 0]], 12).translate(x, FREEBOARD, way * (wide - 0.55)), belt);
    for (const x of [-5.4, -1.8, 1.8, 5.4]) solid.add(turned([[-0.13, 0.26], [-0.13, 0.5], [0, 0.56], [0.13, 0.5], [0.13, 0.26]], 14).rotateX(Math.PI / 2).translate(x, 0.55, way * (wide + 0.14)), finish.rubber);
  }
  solid.add(bar(long * 2, 0.08, wide * 2).translate(0, FREEBOARD - 0.04, 0), deck);
  for (const x of [-long, long]) solid.add(rod([x, FREEBOARD - 0.12, -wide], [x, FREEBOARD - 0.12, wide], 0.11, 6), belt);
  for (let i = 0; i < 6; i += 1) solid.add(bar(0.12, 0.1, 5).translate(4.9 + i * 0.22, FREEBOARD + 0.05 + (i % 2) * 0.1, 0), finish.timber);
  return simplify(mergeGeometries([
    solid.build(),
    placed(container('#8a4a1f'), [-3.4, FREEBOARD, 0], 2),
    placed(container('#28566b'), [-3.2, FREEBOARD + CONTAINER[1], 0], -1),
  ]), 0.08);
}

/** The surface of a skerry here: the highest corner within `reach`. */
export function topOf(rockShape: BufferGeometry, x: number, z: number, reach: number): number {
  const { array, count } = rockShape.getAttribute('position');
  let high = 0;
  for (let i = 0; i < count; i += 1) {
    if (Math.hypot(array[i * 3]! - x, array[i * 3 + 2]! - z) < reach) high = Math.max(high, array[i * 3 + 1]!);
  }
  return high;
}
export const sealRock = (): BufferGeometry => skerry(SEAL_ROCK.radius, 1.5, 'seals');

const COLOURS = ['#7c3426', '#28566b', '#8b8f88', '#8a6a24', '#3d5a4e'];
/** What the harbour does not need when it is seen from the slip: stacks of containers and more sheds further in on the quay. */
export function yard(): BufferGeometry {
  const rng = createRng('stacks');
  const boxes = COLOURS.map((colour) => simplify(container(colour), 0.2));
  const stacks: BufferGeometry[] = [];
  for (const x of [46, 53, 60, 72, 79]) {
    for (const z of [-8, -5, 8, 11, 14, 30, 33]) {
      const high = rng.int(0, 3);
      for (let layer = 0; layer < high; layer += 1) stacks.push(placed(rng.pick(boxes).clone(), [x + rng.next() * 0.12, QUAY + layer * CONTAINER[1], z], rng.next() * 0.8));
    }
  }
  boxes.forEach((one) => one.dispose());
  const store = simplify(shed(), 0.11);
  return mergeGeometries([...stacks, placed(store.clone(), [30, QUAY, 38], 90), placed(store, [14, QUAY, 62], 180)]);
}

/** The skerries, each by itself, so that only those in the picture are drawn. */
export const ROCKS: readonly (() => BufferGeometry)[] = [
  () => mergeGeometries([placed(skerry(LIGHT_ROCK.radius, 3, 'light'), [LIGHT_ROCK.x, 0, LIGHT_ROCK.z]), placed(lighthouse(), [...LIGHTHOUSE])]),
  () => placed(sealRock(), [SEAL_ROCK.x, 0, SEAL_ROCK.z]),
  () => placed(skerry(FAR_ROCK.radius, 2.2, 'far'), [FAR_ROCK.x, 0, FAR_ROCK.z]),
];
