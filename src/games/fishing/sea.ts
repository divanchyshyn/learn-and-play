import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector2 } from 'three';
import type { WebGLProgramParametersWithUniforms } from 'three';
import type { Extra } from '../../three';
import { noiseTexture, tilingNoise } from '../../three/textures';

/** Light in water: how it fades and turns green with depth, and how the waves above throw it on what is below. */

/** The layer, as a mask, of what is below the surface. The camera sees it, and the mirror in the water does not. */
export const BELOW = 1 << 1;

/** One clock for everything that sways, drifts and glitters. It stands still for those who prefer less movement. */
export const clock = { value: 0 };
/** Where something broke the surface, and when: x and the clock. */
const RINGS = 4;
const rings = { value: Array.from({ length: RINGS }, () => new Vector2(0, -100)) };
/** The hull: where its middle is, and how fast it goes. */
const wake = { value: new Vector2(0, 0) };
let latest = 0;

export function ripple(x: number): void {
  rings.value[latest]!.set(x, clock.value);
  latest = (latest + 1) % RINGS;
}
export function moveHull(x: number, speed: number): void {
  wake.value.set(x, speed);
}
export function tick(seconds: number): void {
  clock.value += seconds;
}

const vec = (hex: string): string => `vec3(${new Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;

let net: DataTexture | null = null;
/** The bright net that waves draw on the bottom. */
function netTexture(): DataTexture {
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

const SEA = /* glsl */ `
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

const shared = () => ({ uNet: { value: netTexture() }, uTime: clock });

/** For things in the water that are made with `Solid`: they sway by their \`sway\`, get light through the waves, and fade with distance. */
function under(shader: WebGLProgramParametersWithUniforms, sand: boolean): void {
  Object.assign(shader.uniforms, shared());
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float sway;\nuniform float uTime;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.x += sway * (0.75 * sin(uTime * 0.7 + position.x * 0.5 + position.y * 0.9) + 0.25 * sin(uTime * 1.6 + position.z * 3.0 + position.y * 2.0));
      transformed.z += sway * 0.4 * cos(uTime * 0.55 + position.x);`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${SEA}`)
    .replace('#include <normal_fragment_maps>', sand ? `
      // Ripples that the current has made in the sand.
      float bend_ = texture2D(uNoise, vAt.xz * 0.045).r * 9.0;
      float ridge = sin(vAt.z * 11.0 + vAt.x * 1.6 + bend_ * 2.2);
      relief += ridge * 0.011 * smoothstep(0.35, 0.6, texture2D(uNoise, vAt.zx * 0.06).a);
      #include <normal_fragment_maps>` : '#include <normal_fragment_maps>')
    .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float lit = net(vAt.xz + vAt.y * vec2(0.4, 0.2)) * smoothstep(-0.2, 0.75, vFacing.y);
      gl_FragColor.rgb *= 1.0 + 1.7 * lit;
      gl_FragColor.rgb += ${vec('#ffe0a8')} * lit * 0.13;
      float away = 1.0 - exp(-pow(max(0.0, -vAt.z - 0.8) * 0.21, 1.7));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, sea(vAt.y), away);`);
}
export const SAND: Extra = { key: 'sand', apply: (shader) => under(shader, true) };
export const SUNK: Extra = { key: 'sunk', apply: (shader) => under(shader, false) };

const FLAT = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Far away in the water: a reef and a forest of kelp as shadows, shafts of light, and the surface seen from below. */
export const farWater = (): ShaderMaterial => new ShaderMaterial({
  uniforms: { ...shared(), uNoise: { value: noiseTexture() } },
  vertexShader: FLAT,
  fragmentShader: /* glsl */ `
uniform sampler2D uNoise;
varying vec2 vAt;
${SEA}
/** Kelp standing in a row, from the ground at \`foot\` and about \`tall\` high. */
float forest(vec2 p, float every, float foot, float tall, float seed) {
  float hit = 0.0;
  for (float k = -1.0; k <= 1.0; k += 1.0) {
    float cell = floor(p.x / every) + k;
    vec3 r = fract(sin(vec3(cell * 12.9898, cell * 78.233, cell * 39.425) + seed) * 43758.5453);
    if (r.z < 0.28) continue;
    float h = (p.y - foot) / (tall * (0.45 + 0.75 * r.x));
    float x = (cell + 0.5 + (r.y - 0.5) * 0.7) * every + (0.05 + 0.32 * h * h) * sin(uTime * 0.45 + cell * 1.7 + h * 2.4);
    float wide = 0.1 * every * (0.35 + 1.1 * smoothstep(0.15, 0.5, h)) * (1.0 - smoothstep(0.72, 1.0, h));
    hit = max(hit, (1.0 - smoothstep(wide * 0.75, wide + 0.012, abs(p.x - x))) * step(0.0, h) * step(h, 1.0));
  }
  return hit;
}
void main() {
  vec3 colour = sea(vAt.y);
  float shaft = texture2D(uNoise, vec2((vAt.x + vAt.y * 0.5) * 0.028 + uTime * 0.0012, 0.31 + uTime * 0.0021)).r;
  shaft *= texture2D(uNoise, vec2((vAt.x + vAt.y * 0.5) * 0.083 - uTime * 0.0023, 0.77)).r;
  colour += ${vec('#bdeed6')} * smoothstep(0.2, 0.55, shaft) * exp(vAt.y * 0.42) * 0.55;
  float far = -4.0 + 2.3 * texture2D(uNoise, vec2(vAt.x * 0.013 + 0.2, 0.5)).r + 0.5 * texture2D(uNoise, vec2(vAt.x * 0.07, 0.2)).r;
  colour = mix(colour, sea(vAt.y - 0.9) * 0.86, 0.5 * (1.0 - smoothstep(far - 0.1, far, vAt.y)));
  colour = mix(colour, sea(vAt.y - 1.2) * 0.8, 0.45 * forest(vAt, 0.62, -5.0, 3.1, 1.0));
  float near = -4.9 + 1.9 * texture2D(uNoise, vec2(vAt.x * 0.021 + 0.61, 0.15)).r + 0.4 * texture2D(uNoise, vec2(vAt.x * 0.11, 0.8)).r;
  colour = mix(colour, sea(vAt.y - 1.6) * 0.66, 0.7 * (1.0 - smoothstep(near - 0.06, near, vAt.y)));
  // The underside of the waves.
  float under = exp(vAt.y * 2.6);
  float glint = net(vec2(vAt.x * 0.55, 6.0 / (0.35 - vAt.y)));
  colour += ${vec('#e9fbe6')} * under * (0.12 + 1.1 * glint);
  gl_FragColor = vec4(colour, 1.0);
  ${OUT}
}`,
});

/** The water between the player and everything else. Its upper edge is the surface, and it moves. */
export const nearWater = (): ShaderMaterial => new ShaderMaterial({
  uniforms: { ...shared(), uNoise: { value: noiseTexture() }, uRings: rings, uWake: wake },
  transparent: true,
  depthWrite: false,
  // It hides a little of what is behind it, and adds light on top of that.
  premultipliedAlpha: true,
  vertexShader: FLAT,
  fragmentShader: /* glsl */ `
uniform sampler2D uNoise;
uniform vec2 uRings[${RINGS}];
uniform vec2 uWake;
varying vec2 vAt;
${SEA}
/** From light to what the screen shows, because that is where the two are added. */
vec3 shown(vec3 light) {
  #ifdef TONE_MAPPING
  light = toneMapping(light);
  #endif
  return linearToOutputTexel(vec4(light, 1.0)).rgb;
}
float surface(float x) {
  float h = 0.034 * (1.0 + sin(x * 1.15 + uTime * 1.05)) + 0.02 * (1.0 + sin(x * 2.9 - uTime * 1.5)) + 0.007 * sin(x * 7.3 + uTime * 2.6);
  for (int i = 0; i < ${RINGS}; i += 1) {
    float age = uTime - uRings[i].y;
    if (age > 3.0 || age < 0.0) continue;
    float out_ = abs(x - uRings[i].x) - age * 1.5;
    h += 0.17 * exp(-age * 1.7) * cos(out_ * 7.0) * exp(-out_ * out_ * 4.0);
  }
  // The bow pushes a wave, and the stern draws one.
  float fast = min(abs(uWake.y), 4.0) * 0.25;
  float bow = x - uWake.x - 3.2;
  float stern = x - uWake.x + 3.3;
  return max(-0.02, h + fast * (0.2 * exp(-bow * bow * 5.0) + 0.13 * exp(-stern * stern * 2.0) * (1.0 + 0.4 * sin(x * 9.0 + uTime * 8.0))));
}
void main() {
  float depth = surface(vAt.x) - vAt.y;
  float soft = fwidth(depth) + 0.002;
  if (depth < -soft) discard;
  float inside = smoothstep(-soft, soft, depth);
  float veil = 0.16 + 0.16 * smoothstep(0.5, 5.0, depth);
  vec3 colour = shown(sea(-depth));
  // Shafts of light that lean the way the sun does.
  float lean = vAt.x + vAt.y * 0.42;
  float shaft = texture2D(uNoise, vec2(lean * 0.037 - uTime * 0.0016, uTime * 0.0027)).r * texture2D(uNoise, vec2(lean * 0.13 + uTime * 0.0021, 0.4)).r;
  vec3 light = vec3(1.0, 0.93, 0.78) * smoothstep(0.24, 0.6, shaft) * exp(-depth * 0.5) * smoothstep(0.0, 0.5, depth) * 0.3;
  // Thick glass where the water meets the lens, with the sky in its edge.
  float edge = exp(-pow((depth - 0.02) / 0.028, 2.0));
  float glass = exp(-pow((depth - 0.1) / 0.06, 2.0));
  float glitter = 0.55 + 0.9 * texture2D(uNoise, vec2(vAt.x * 0.21 - uTime * 0.012, 0.1)).r;
  colour = mix(colour, vec3(0.07, 0.36, 0.4), glass * 0.5);
  veil = mix(veil, 0.6, glass * 0.5);
  colour = mix(colour, vec3(0.98, 0.93, 0.85) * min(glitter, 1.0), edge * 0.85);
  veil = mix(veil, 1.0, edge * 0.85);
  // Foam where the hull moves.
  float near = exp(-pow((abs(vAt.x - uWake.x) - 3.0) * 1.1, 2.0)) * min(abs(uWake.y), 1.5);
  float foam = near * smoothstep(0.42, 0.6, texture2D(uNoise, vec2(vAt.x * 0.33, vAt.y * 0.5 + uTime * 0.05)).b) * exp(-depth * 5.0);
  colour = mix(colour, vec3(0.8, 0.86, 0.84), min(foam, 0.9));
  veil = mix(veil, 1.0, min(foam, 0.9));
  gl_FragColor = vec4(colour * veil + light, veil) * inside;
}`,
});

export interface Swimmer {
  material: MeshStandardMaterial;
  /** Where the tail is in its beat, how far it goes, and how deep the animal is. */
  beat: { value: number };
  reach: { value: number };
  depth: { value: number };
}

/** Wet skin and a tail that beats. Whales and seals beat it up and down. `haze` is how much water is in front of it. */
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
