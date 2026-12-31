import { knollAt } from '../three/island/places';
import { cabinRock, sealRock, skerry, topOf } from './models';
import { SKERRIES } from './world';

/** How high the skerries are, measured once from the shapes that are drawn, a metre apart. */
const ROCKS = [() => skerry(SKERRIES[0]!.radius, 3, 'light'), sealRock, () => skerry(SKERRIES[2]!.radius, 2.2, 'far'), cabinRock];
let measured: { reach: number; heights: Float32Array }[] | null = null;
function measure(): NonNullable<typeof measured> {
  return ROCKS.map((make, i) => {
    const shape = make();
    const reach = Math.ceil(SKERRIES[i]!.radius * 1.15) + 1;
    const heights = new Float32Array((reach * 2 + 1) ** 2).map((_, at) => topOf(shape, (at % (reach * 2 + 1)) - reach, Math.floor(at / (reach * 2 + 1)) - reach, 1.7));
    shape.dispose();
    return { reach, heights };
  });
}

/** The height of the rock here above the sea, for something that stands on it. 0 where there is only sea. */
export function rockAt(x: number, z: number): number {
  for (let i = 0; i < SKERRIES.length; i += 1) {
    const { x: middleX, z: middleZ, radius } = SKERRIES[i]!;
    if (Math.hypot(x - middleX, z - middleZ) > radius * 1.15) continue;
    measured ??= measure();
    const { reach, heights } = measured[i]!;
    const [across, down] = [x - middleX + reach, z - middleZ + reach];
    const [a, b] = [Math.floor(across), Math.floor(down)];
    const at = (dx: number, dz: number): number => heights[(b + dz) * (reach * 2 + 1) + a + dx] ?? 0;
    const [fx, fz] = [across - a, down - b];
    return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fz) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fz;
  }
  return Math.max(0, knollAt(x, z));
}
