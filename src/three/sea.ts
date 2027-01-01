import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, RGBAFormat } from 'three';
import { UNMIRRORED } from './layers';
import { tilingNoise } from './textures';

/** What every scene under water shares: one clock, the bright net that waves draw, and animals that swim. */

/** The layer, as a mask, of what is below the surface. The camera sees it, and the mirror in the water does not. */
export const BELOW = 1 << UNMIRRORED;

/** One clock for everything that sways, drifts and glitters. It stands still for those who prefer less movement. */
export const clock = { value: 0 };
export function tick(seconds: number): void {
  clock.value += seconds;
}

/** A colour in GLSL. */
export const vec = (hex: string): string => `vec3(${new Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;

let net: DataTexture | null = null;
/** The bright net that waves draw on the bottom. */
export function netTexture(): DataTexture {
  if (net) return net;
  const size = 128;
  const lines = tilingNoise(size, 8, 1, 'net', true);
  const data = new Uint8Array(size * size * 4);
  lines.forEach((v, i) => data.fill(v * 255, i * 4, i * 4 + 4));
  net = new DataTexture(data, size, size, RGBAFormat);
  net.wrapS = net.wrapT = RepeatWrapping;
  net.magFilter = LinearFilter;
  net.minFilter = LinearMipmapLinearFilter;
  net.generateMipmaps = true;
  net.needsUpdate = true;
  return net;
}

/** The colour of the water by depth, and the light through the waves. */
export const SEA = /* glsl */ `
uniform sampler2D uNet;
uniform float uTime;
/** The colour of water with nothing in it, by depth. */
vec3 sea(float y) {
  float d = clamp(-y / 5.0, 0.0, 1.0);
  vec3 c = mix(${vec('#8fd0bb')}, ${vec('#2f8f97')}, smoothstep(0.0, 0.34, d));
  return mix(c, ${vec('#0b4457')}, smoothstep(0.22, 1.0, d));
}
float net(vec2 p) {
  float a = texture2D(uNet, p * 0.115 + uTime * vec2(0.0085, 0.006)).r;
  float b = texture2D(uNet, p * 0.142 + 0.4 - uTime * vec2(0.007, 0.0095)).r;
  float c = min(a, b);
  return c * c * c * c * c;
}
`;

export const shared = () => ({ uNet: { value: netTexture() }, uTime: clock });

export interface Swimmer {
  material: MeshStandardMaterial;
  /** Where the tail is in its beat, how far it goes, and how deep the animal is. */
  beat: { value: number };
  reach: { value: number };
  depth: { value: number };
}

/** Wet skin and a tail that beats. Seals beat it up and down. `haze` is how much water is in front of it. */
export function swimmer({ phase = 0, haze = 0, upDown = false }: { phase?: number; haze?: number; upDown?: boolean }): Swimmer {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.12, side: DoubleSide });
  const [beat, reach, depth] = [{ value: phase }, { value: 1 }, { value: -2 }];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared(), { uBeat: beat, uReach: reach, uDepth: depth });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBeat;\nuniform float uReach;\nuniform float uDepth;\nvarying float vDepth;\nvarying vec2 vOver;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float back = max(0.0, 0.5 - position.x);
        float turn_ = uBeat + position.x * 4.7;
        vDepth = uDepth;
        #ifdef USE_INSTANCING
        turn_ += instanceMatrix[3].x * 5.0 + instanceMatrix[3].y * 17.0;
        vDepth = instanceMatrix[3].y;
        #endif
        transformed.${upDown ? 'y' : 'z'} += uReach * 0.075 * pow(back, 1.8) * sin(turn_);
        vOver = position.xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vDepth;\nvarying vec2 vOver;\n${SEA}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb *= 1.0 + 0.9 * net(vOver * 5.0 + vDepth) * step(vDepth, 0.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, sea(vDepth), ${haze.toFixed(3)});`);
  };
  material.customProgramCacheKey = () => `swimmer ${haze} ${upDown}`;
  return { material, beat, reach, depth };
}
