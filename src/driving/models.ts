import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../maths';
import { CONTAINER, container, finish, placed, QUAY, shed, Solid } from '../three';
import type { Finish } from '../three';
import { bar, rod, skin, turned } from '../three/shapes';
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
  () => placed(skerry(SEAL_ROCK.radius, 1.5, 'seals'), [SEAL_ROCK.x, 0, SEAL_ROCK.z]),
  () => placed(skerry(FAR_ROCK.radius, 2.2, 'far'), [FAR_ROCK.x, 0, FAR_ROCK.z]),
];
