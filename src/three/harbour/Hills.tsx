import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferAttribute, MeshStandardMaterial, Points, PointsMaterial, BufferGeometry } from 'three';
import { createRng } from '../../maths';
import { skin } from '../shapes';
import { cragTexture, glowTexture, noiseTexture, tilingNoise } from '../textures';

const SIZE = 128;

/** How far away the shore is in this direction. */
const shore = (angle: number): number => 330 + 90 * Math.sin(angle * 3 + 1) + 40 * Math.sin(angle * 7);

/** Reads noise that repeats between its points, on a curve through them, so that peaks stay sharp and slopes have no creases. */
function reader(noise: Float32Array): (x: number, y: number) => number {
  const curve = (f: number) => [((2 - f) * f - 1) * f / 2, ((3 * f - 5) * f * f + 2) / 2, ((4 - 3 * f) * f + 1) * f / 2, (f - 1) * f * f / 2] as const;
  return (x, y) => {
    const [a, b] = [Math.floor(x), Math.floor(y)];
    const [across, down] = [curve(x - a), curve(y - b)];
    let sum = 0;
    for (let j = 0; j < 4; j += 1) {
      const row = ((b + j - 1) & (SIZE - 1)) * SIZE;
      for (let i = 0; i < 4; i += 1) sum += noise[row + ((a + i - 1) & (SIZE - 1))]! * across[i]! * down[j]!;
    }
    // The curve can swing a little below zero.
    return Math.max(0, sum);
  };
}

/** Mountains around a fjord. Their colours are in `GROUND`. */
function land(): BufferGeometry {
  const broad = reader(tilingNoise(SIZE, 5, 5, 'hills', true));
  const sharp = reader(tilingNoise(SIZE, 9, 3, 'gullies', true));
  const height = (angle: number, v: number): number => {
    const far = shore(angle) + v * 620;
    const [x, z] = [Math.cos(angle) * far, -Math.sin(angle) * far];
    // The fjord opens to the sea in one direction.
    const opening = 1 - 0.8 * Math.exp(-(((angle - 1.95) / 0.22) ** 2));
    const rise = Math.min(1, v * 3.2) ** 0.8;
    const mountain = broad(x * 0.11 + 40, z * 0.11) ** 1.7 * Math.min(1, 0.35 + v * 1.3);
    // Ridges and side valleys. They bend with the mountain, and are deepest high up.
    const bend = mountain * 24;
    const gullies = (sharp(x * 0.17 + bend, z * 0.17 - bend) - 0.55) * (10 + 70 * mountain);
    return -2 + rise * (14 + 165 * mountain + gullies * Math.min(1, v * 6)) * opening;
  };
  const [around, out] = [420, 36];
  const geometry = skin((u, t, at) => {
    const angle = Math.PI * 2 * (1 - u);
    // The rows are closest at the front, where the slopes are seen best.
    const v = t ** 1.4;
    const far = shore(angle) + v * 620;
    at.set(Math.cos(angle) * far, height(angle, v), -Math.sin(angle) * far);
  }, around, out);

  // How much lower each place is than the land around it. Less of the sky reaches down there.
  const at = geometry.getAttribute('position');
  const row = out + 1;
  const hollow = new Float32Array(at.count);
  for (let i = 0; i < at.count; i += 1) {
    const [side, step] = [Math.floor(i / row) % around, i % row];
    const y = (sideways: number, outwards: number) => at.getY(((side + sideways + around) % around) * row + Math.max(0, Math.min(out, step + outwards)));
    hollow[i] = Math.max(-1, Math.min(1, ((y(-3, 0) + y(3, 0) + y(0, -2) + y(0, 2)) / 4 - at.getY(i)) / 14));
  }
  // The ring closes here. Both ends must catch the light alike, or a line shows.
  const facing = geometry.getAttribute('normal');
  for (let i = 0; i < row; i += 1) {
    const last = around * row + i;
    const both = [facing.getX(i) + facing.getX(last), facing.getY(i) + facing.getY(last), facing.getZ(i) + facing.getZ(last)] as const;
    const long = Math.hypot(...both);
    for (const end of [i, last]) facing.setXYZ(end, both[0] / long, both[1] / long, both[2] / long);
  }
  geometry.setAttribute('hollow', new BufferAttribute(hollow, 1));
  return geometry;
}

/** Forest below, rock above and where it is steep, and snow at the top. */
const GROUND = /* glsl */ `
#include <color_fragment>
vec4 crag = texture2D(uCrags, vAt.xz * 0.0085);
vec4 stone = texture2D(uCrags, vAt.zx * 0.031 + 0.37);
vec4 patches = texture2D(uNoise, vAt.xz * 0.006);
vec4 grain = texture2D(uNoise, vAt.zx * 0.043);
vec3 facing = normalize(vFacing);
// The slope of the land, and on top of it the gullies and ledges that are too small for the shape itself.
vec2 lean = (crag.rg - 0.5) * 1.5 + (stone.gr - 0.5) * 0.9;
float high = vAt.y + (patches.r - 0.5) * 34.0 + (crag.b - 0.5) * 22.0;
float steep = 1.0 - normalize(vec3(facing.x + lean.x * 0.5, facing.y, facing.z + lean.y * 0.5)).y;
float bare = smoothstep(58.0, 80.0, high + steep * 40.0 + (grain.r - 0.5) * 16.0);
float snow = smoothstep(84.0, 96.0, high - steep * 62.0 + vHollow * 9.0 + (grain.r - 0.5) * 14.0);
vec3 forest = mix(vec3(0.016, 0.03, 0.018), vec3(0.05, 0.068, 0.03), grain.b * 0.65 + patches.g * 0.35);
vec3 rock = vec3(0.112, 0.114, 0.112) * (0.45 + 0.65 * stone.b + 0.45 * patches.b);
vec3 ground = mix(mix(forest, rock, bare), vec3(0.6, 0.66, 0.7), snow);
// A strip of bare rock where the sea reaches.
ground = mix(vec3(0.15, 0.145, 0.13) * (0.5 + grain.b), ground, smoothstep(1.0, 3.5, vAt.y + grain.b * 2.0));
diffuseColor.rgb = ground * (1.0 - 0.42 * vHollow);
// Trees and snow lie over the smallest edges.
lean *= mix(mix(0.6, 1.0, bare), 0.62, snow);
`;

function townLights(): BufferGeometry {
  const { next } = createRng('town');
  const points: number[] = [];
  const colours: number[] = [];
  for (let i = 0; i < 260; i += 1) {
    const angle = Math.PI * (-0.2 + 1.4 * (i < 150 ? 0.52 + 0.16 * next() ** 2 : next()));
    const far = shore(angle) + 6;
    points.push(Math.cos(angle) * far, 1 + next() ** 2 * 11, -Math.sin(angle) * far);
    const warm = next();
    colours.push(1, 0.62 + warm * 0.3, 0.3 + warm * 0.5);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3));
  return geometry;
}

/** The far shore. It ends the sea softly instead of with a line. It stands in the middle of the world, so do not move it. */
export function Hills() {
  const { ground, material, lights } = useMemo(() => {
    const made = new MeshStandardMaterial({ roughness: 1 });
    made.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uNoise: { value: noiseTexture() }, uCrags: { value: cragTexture() } });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float hollow;\nvarying float vHollow;\nvarying vec3 vAt;\nvarying vec3 vFacing;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;\nvFacing = normal;\nvHollow = hollow;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHollow;\nvarying vec3 vAt;\nvarying vec3 vFacing;\nuniform sampler2D uNoise;\nuniform sampler2D uCrags;')
        .replace('#include <color_fragment>', GROUND)
        .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * vec3(facing.x + lean.x, facing.y, facing.z + lean.y));');
    };
    const points = new Points(townLights(), new PointsMaterial({ size: 7, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending }));
    return { ground: land(), material: made, lights: points };
  }, []);
  useEffect(() => () => {
    ground.dispose();
    material.dispose();
    lights.geometry.dispose();
    (lights.material as PointsMaterial).dispose();
  }, [ground, material, lights]);
  return (
    <>
      <mesh geometry={ground} material={material} />
      <primitive object={lights} />
    </>
  );
}
