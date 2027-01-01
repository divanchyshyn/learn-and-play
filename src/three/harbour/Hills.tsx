import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry as Geometry, MeshStandardMaterial, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { STAND_IN, UNMIRRORED } from '../layers';
import { once } from '../once';
import { sectors } from '../sectors';
import { skin } from '../shapes';
import { Shoreline } from '../shore/Shoreline';
import { RESORT } from '../shore/sites';
import { cragTexture, noiseTexture } from '../textures';
import { DRAWN, INLAND, mountainAt } from './land';
import { shore } from './places';

/** So many parts around the fjord, so that only those in the picture cost anything. */
const PARTS = 8;

/** Mountains around a fjord. Their colours are in `GROUND`. */
const land = once((): { seen: BufferGeometry[]; mirrored: BufferGeometry[] } => {
  const { around, out, bend } = DRAWN;
  const geometry = skin((u, t, at) => {
    const angle = Math.PI * 2 * (1 - u);
    const v = t ** bend;
    const far = shore(angle) + v * INLAND;
    at.set(Math.cos(angle) * far, mountainAt(angle, v), -Math.sin(angle) * far);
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
  // The same corners, but only every other one each way.
  const coarse = new Geometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) coarse.setAttribute(name, attribute);
  const index: number[] = [];
  for (let side = 0; side < around; side += 2) {
    for (let step = 0; step < out; step += 2) {
      const k = side * row + step;
      index.push(k, k + 2 * row, k + 2, k + 2, k + 2 * row, k + 2 * row + 2);
    }
  }
  coarse.setIndex(index);
  return { seen: sectors(geometry, PARTS), mirrored: sectors(coarse, PARTS) };
});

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
// At the ski resort it lies further down.
float resort = 1.0 - smoothstep(uResort.z * 0.45, uResort.z, distance(vAt.xz, uResort.xy) + (patches.g - 0.5) * 50.0);
float snow = smoothstep(84.0 - 86.0 * resort, 96.0 - 82.0 * resort, high - steep * 62.0 + vHollow * 9.0 + (grain.r - 0.5) * 14.0);
vec3 forest = mix(vec3(0.016, 0.03, 0.018), vec3(0.05, 0.068, 0.03), grain.b * 0.65 + patches.g * 0.35);
vec3 rock = vec3(0.112, 0.114, 0.112) * (0.45 + 0.65 * stone.b + 0.45 * patches.b);
vec3 ground = mix(mix(forest, rock, bare), vec3(0.6, 0.66, 0.7), snow);
// A strip of bare rock where the sea reaches.
ground = mix(vec3(0.15, 0.145, 0.13) * (0.5 + grain.b), ground, smoothstep(1.0, 3.5, vAt.y + grain.b * 2.0));
diffuseColor.rgb = ground * (1.0 - 0.42 * vHollow);
// Trees and snow lie over the smallest edges.
lean *= mix(mix(0.6, 1.0, bare), 0.62, snow);
`;

/** The far shore, and those who live there. It ends the sea softly instead of with a line. It stands in the middle of the world, so do not move it. */
export function Hills() {
  const { ground, material } = useMemo(() => {
    const made = new MeshStandardMaterial({ roughness: 1 });
    made.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uNoise: { value: noiseTexture() }, uCrags: { value: cragTexture() }, uResort: { value: new Vector3(RESORT.x, RESORT.z, RESORT.radius) } });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float hollow;\nvarying float vHollow;\nvarying vec3 vAt;\nvarying vec3 vFacing;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;\nvFacing = normal;\nvHollow = hollow;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHollow;\nvarying vec3 vAt;\nvarying vec3 vFacing;\nuniform sampler2D uNoise;\nuniform sampler2D uCrags;\nuniform vec3 uResort;')
        .replace('#include <color_fragment>', GROUND)
        .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * vec3(facing.x + lean.x, facing.y, facing.z + lean.y));');
    };
    return { ground: land(), material: made };
  }, []);
  useEffect(() => () => {
    for (const part of [...ground.seen, ...ground.mirrored]) part.dispose();
    material.dispose();
  }, [ground, material]);
  return (
    <>
      {ground.seen.map((part, i) => <mesh key={i} geometry={part} material={material} layers={UNMIRRORED} />)}
      {ground.mirrored.map((part, i) => <mesh key={i} geometry={part} material={material} layers={STAND_IN} />)}
      <Shoreline />
    </>
  );
}
