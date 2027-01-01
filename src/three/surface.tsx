import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial } from 'three';
import type { MeshStandardMaterialParameters, WebGLProgramParametersWithUniforms } from 'three';
import { air } from './air';
import { noiseTexture } from './textures';

const VERTEX_HEAD = /* glsl */ `
varying vec3 vAt;
varying vec3 vFacing;
#ifdef OWN_FINISH
attribute vec3 finish;
varying vec3 vFinish;
#endif
`;
const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vAt = position;
vFacing = normal;
#ifdef OWN_FINISH
vFinish = finish;
#endif
#ifdef IN_WORLD
vAt = (modelMatrix * vec4(position, 1.0)).xyz;
vFacing = mat3(modelMatrix) * normal;
#endif
`;
const FRAGMENT_HEAD = /* glsl */ `
uniform sampler2D uNoise;
uniform float uWet;
uniform float uSnow;
uniform float uScale;
varying vec3 vAt;
varying vec3 vFacing;
#ifdef OWN_FINISH
varying vec3 vFinish;
#endif
vec3 bumped(vec3 n, vec3 at, float height) {
  vec3 dx = dFdx(at);
  vec3 dy = dFdy(at);
  vec3 r1 = cross(dy, n);
  vec3 r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * n - grad);
}
/** The surface seen from the side it faces most. */
vec2 flatten(vec3 p, vec3 n) {
  vec3 a = abs(n);
  return a.y > a.x && a.y > a.z ? p.xz : (a.x > a.z ? p.zy : p.xy);
}
`;

/** Dirt, streaks and rust that follow the shape, for anything made with `Solid`. */
const WORN = /* glsl */ `
#include <color_fragment>
vec2 spot = flatten(vAt * uScale, vFacing);
vec4 broad = texture2D(uNoise, spot * 0.17);
vec4 fine = texture2D(uNoise, spot * 0.9);
float upright = 1.0 - smoothstep(0.35, 0.8, abs(vFacing.y));
float streak = texture2D(uNoise, vec2(spot.x * 0.9, spot.y * 0.05)).g;
float wear = vFinish.z;
float dirt = wear * (0.55 * smoothstep(0.45, 0.8, broad.r) + 0.5 * upright * smoothstep(0.55, 0.9, streak) + 0.25 * fine.b);
diffuseColor.rgb *= 1.0 - 0.6 * dirt;
float rust = smoothstep(0.985, 1.12, wear * 0.62 + broad.g * 0.42 + fine.r * 0.2);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.075, 0.03) * (0.6 + fine.b), rust);
// A thin layer of snow on what faces up.
float lies = uSnow * smoothstep(0.55, 0.9, vFacing.y) * smoothstep(0.2, 0.5, broad.r * 0.5 + fine.r * 0.5);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.71), lies * 0.85);
float worn = clamp(vFinish.x + (fine.r - 0.5) * 0.45 * wear + dirt * 0.25 + rust * 0.4, 0.03, 1.0);
float relief = (fine.r * 0.004 + fine.b * 0.0015) * wear / uScale;
`;

/** Cast concrete: joints, patches, stains, and puddles when it has rained. */
const CAST = /* glsl */ `
#include <color_fragment>
vec2 spot = flatten(vAt, vFacing);
vec4 broad = texture2D(uNoise, spot * 0.045);
vec4 middle = texture2D(uNoise, spot * 0.21);
vec4 fine = texture2D(uNoise, spot * 1.3);
float level = smoothstep(0.8, 0.98, vFacing.y);
float tone = 0.72 + 0.32 * broad.r + 0.22 * (middle.r - 0.5) + 0.22 * (fine.b - 0.5);
float stain = smoothstep(0.58, 0.85, middle.a * 0.6 + broad.g * 0.5);
tone *= 1.0 - 0.3 * stain * level;
tone *= 0.82 + 0.36 * texture2D(uNoise, spot * 0.0063).r;
vec2 slab = abs(fract(spot / vec2(5.0, 5.0)) - 0.5) * 5.0;
float gap = 2.5 - max(slab.x, slab.y);
float thin = max(0.045, fwidth(gap) * 1.4);
float joint = (1.0 - smoothstep(thin * 0.3, thin, gap)) * 0.045 / thin;
tone *= 1.0 - 0.55 * joint;
// Runs below the edge of the quay, and weed where the tide reaches.
float run = texture2D(uNoise, vec2(spot.x * 0.35, spot.y * 0.03)).g;
tone *= 1.0 - (1.0 - level) * 0.5 * smoothstep(0.45, 0.85, run);
diffuseColor.rgb *= tone;
float tide = smoothstep(1.0, 0.35, vAt.y + (middle.r - 0.5) * 0.7);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.027, 0.014) * (0.6 + fine.r), tide * 0.92);
float damp = uWet * smoothstep(0.3, 0.75, broad.r * 0.7 + middle.a * 0.45);
float puddle = level * smoothstep(0.58, 0.64, uWet * (broad.a * 0.75 + middle.r * 0.3)) * (1.0 - tide);
diffuseColor.rgb *= 1.0 - 0.32 * damp - 0.3 * puddle;
// Snow that lies in patches, and is trodden away between them.
float lies = uSnow * level * smoothstep(0.34, 0.56, broad.r * 0.55 + middle.r * 0.3 + fine.r * 0.15);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.71), lies * 0.9);
float worn = mix(0.93 - 0.35 * damp * level, 0.04, puddle);
worn = mix(worn, 0.5, tide);
float relief = (fine.r * 0.007 + fine.b * 0.003 + middle.r * 0.006 - joint * 0.008 * step(thin, 0.0451)) * (1.0 - puddle);
`;

/** What a game adds to the surface, such as light through water. Two with the same key must do the same. */
export interface Extra {
  key: string;
  apply: (shader: WebGLProgramParametersWithUniforms) => void;
}

function dress(material: MeshStandardMaterial, colour: string, defines: Record<string, string>, uniforms: Record<string, { value: unknown }>, ownFinish: boolean, extra?: Extra): void {
  material.defines = { ...material.defines, ...defines };
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`).replace('#include <begin_vertex>', VERTEX_BODY);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <color_fragment>', colour)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = worn;')
      .replace('#include <metalnessmap_fragment>', ownFinish ? 'float metalnessFactor = vFinish.y * (1.0 - rust);' : 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumped(normal, -vViewPosition, relief);');
    extra?.apply(shader);
  };
  material.customProgramCacheKey = () => (ownFinish ? 'worn' : 'cast') + (extra?.key ?? '');
}

/** The material for geometry from `Solid`: paint, steel, rubber, glass and timber in one. */
export function Surface({ scale = 1, extra, ...rest }: { scale?: number; /** From outside the component. */ extra?: Extra } & MeshStandardMaterialParameters) {
  const material = useMemo(() => {
    const made = new MeshStandardMaterial({ vertexColors: true, ...rest });
    dress(made, WORN, { OWN_FINISH: '' }, { uNoise: { value: noiseTexture() }, uWet: air.uniforms.uWet, uSnow: air.uniforms.uSnow, uScale: { value: scale } }, true, extra);
    return made;
    // Made once per use: its settings do not change while it is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale]);
  useEffect(() => () => material.dispose(), [material]);
  return <primitive object={material} attach="material" />;
}

/** Ground, quays and foundations. The pattern follows the world, so pieces join without a seam. */
export function CastConcrete({ colour = '#a3a29a' }: { colour?: string }) {
  const material = useMemo(() => {
    const made = new MeshStandardMaterial({ color: colour });
    dress(made, CAST, { IN_WORLD: '' }, { uNoise: { value: noiseTexture() }, uWet: air.uniforms.uWet, uSnow: air.uniforms.uSnow, uScale: { value: 1 } }, false);
    return made;
  }, [colour]);
  useEffect(() => () => material.dispose(), [material]);
  return <primitive object={material} attach="material" />;
}
