import { useFrame } from '@react-three/fiber';
import { use, useEffect, useMemo } from 'react';
import { PlaneGeometry, Vector2 } from 'three';
import type { ShaderMaterial } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { useReducedMotion } from '../ui/useReducedMotion';
import { DETAIL, SEA_LATE, STAND_IN } from './layers';
import { air } from './air';
import { Quality } from './quality';
import { rippleTexture } from './textures';

const VERTEX = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vMirror;
varying vec3 vWorld;
void main() {
  vMirror = textureMatrix * vec4(position, 1.0);
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D tDiffuse;
uniform sampler2D uRipples;
uniform vec3 uDeep;
uniform vec3 uHaze;
uniform float uHazeDensity;
uniform vec3 uSunDirection;
uniform vec3 uSunColour;
uniform float uRipple;
uniform float uFoam;
uniform float uTime;
varying vec4 vMirror;
varying vec3 vWorld;
void main() {
  vec3 toEye = cameraPosition - vWorld;
  float far = length(toEye);
  vec3 eye = toEye / far;
  vec2 p = vWorld.xz;
  vec2 slow = texture2D(uRipples, p * 0.021 + uTime * vec2(0.006, 0.004)).rg - 0.5;
  vec3 wave = texture2D(uRipples, p * vec2(0.075, 0.095) + slow * 0.12 + uTime * vec2(-0.012, 0.016) * (1.0 + uFoam)).rgb;
  vec2 middle = wave.rg - 0.5;
  vec3 little = texture2D(uRipples, p * vec2(0.31, 0.38) + uTime * vec2(0.03, -0.022)).rgb;
  vec2 small = little.rg - 0.5;
  // Gusts: some patches of the harbour are smoother than others.
  float gust = smoothstep(0.25, 0.7, texture2D(uRipples, p * 0.006 + uTime * 0.001).b * 1.25);
  vec2 slope = (slow * 0.5 + middle * 0.55 + small * 0.4 * (0.35 + gust)) * uRipple;
  vec3 n = normalize(vec3(slope.x * 0.32, 1.0, slope.y * 0.32));

  // Waves smear a reflection mostly up and down, and less the further away it is.
  vec2 mirror = vMirror.xy / vMirror.w;
  float bend = 0.17 / (1.0 + far * 0.022);
  mirror += vec2(slope.x * 0.35, abs(slope.y) * 0.75 + slope.y * 0.35) * bend;
  vec3 reflected = texture2D(tDiffuse, clamp(mirror, 0.002, 0.998)).rgb;

  float facing = max(dot(n, eye), 0.02);
  float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
  // From far away one sees the fronts of the waves, which reflect less than a mirror would.
  fresnel = min(fresnel, 0.72);
  vec3 body = uDeep * (0.75 + 1.4 * max(slope.y + slope.x, 0.0));
  vec3 colour = mix(body, reflected, fresnel);

  vec3 half_ = normalize(eye + uSunDirection);
  float glint = pow(max(dot(normalize(vec3(slope.x * 0.6, 1.0, slope.y * 0.6)), half_), 0.0), 420.0);
  colour += uSunColour * glint;

  // In a storm the tops of the waves break, in streaks along the wind.
  if (uFoam > 0.0) {
    vec2 wind = vec2(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34);
    float streak = texture2D(uRipples, wind * vec2(0.018, 0.085) + slow * 0.1 + uTime * vec2(-0.011, 0.0)).b;
    float crest = smoothstep(0.52, 0.8, wave.b) * smoothstep(0.5, 0.75, streak) * (0.35 + 0.9 * little.b);
    colour = mix(colour, uHaze * 1.45, min(crest * uFoam, 0.8));
  }

  float haze = 1.0 - exp(-uHazeDensity * uHazeDensity * far * far);
  colour = mix(colour, uHaze, haze);
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** How much of the picture the mirror has, each way. The waves blur the rest. */
const SHARE = 0.5;

export interface Sea {
  water: Reflector;
  /** Whether the mirror shows what is in `DETAIL` too. */
  show: (detail: boolean) => void;
}

export function makeSea(size: number): Sea {
  const water = new Reflector(new PlaneGeometry(size, size), {
    clipBias: 0.001,
    // Something far away is only a few points wide. Without this it hops from one to the next when it moves.
    multisample: 4,
    shader: {
      name: 'Water',
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uRipples: { value: null },
        uDeep: { value: null }, uHaze: { value: null }, uHazeDensity: { value: 0 }, uSunDirection: { value: null },
        uSunColour: { value: null }, uRipple: { value: 1 }, uFoam: { value: 0 }, uTime: { value: 20 },
      },
    },
  });
  const { uniforms } = water.material as ShaderMaterial;
  uniforms.uRipples!.value = rippleTexture();
  // Not copies, so that they follow the weather.
  const { uDeep, uHaze, uHazeDensity, uSunDirection, uGlint, uRipple, uFoam } = air.uniforms;
  Object.assign(uniforms, { uDeep, uHaze, uHazeDensity, uSunDirection, uSunColour: uGlint, uRipple, uFoam });
  water.rotation.x = -Math.PI / 2;
  water.renderOrder = SEA_LATE;
  let detailed = true;
  // The mirror is drawn in every picture, also on a slow device. An old one lies still on the water while the world
  // moves on, and then jumps, which is seen best on what is far away. Show less in it instead, never less often.
  const mirror = water.onBeforeRender;
  const pixels = new Vector2();
  water.onBeforeRender = (...args) => {
    const [gl, , camera] = args;
    gl.getDrawingBufferSize(pixels).multiplyScalar(SHARE).ceil();
    water.getRenderTarget().setSize(pixels.x, pixels.y);
    // It copies the camera with its layers.
    const { layers } = water.getReflectionCamera(camera);
    layers.set(0);
    layers.enable(STAND_IN);
    if (detailed) layers.enable(DETAIL);
    mirror.apply(water, args);
  };
  return { water, show: (detail) => { detailed = detail; } };
}

/** The sea at y = 0, with the harbour mirrored in it. */
export function Water({ size = 1600 }: { size?: number }) {
  const still = useReducedMotion();
  const quality = use(Quality);
  const sea = useMemo(() => makeSea(size), [size]);
  const { water } = sea;
  useEffect(() => sea.show(quality === 0), [sea, quality]);
  useEffect(() => () => {
    water.dispose();
    water.geometry.dispose();
  }, [water]);
  useFrame((_, delta) => {
    if (!still) (water.material as ShaderMaterial).uniforms.uTime!.value += Math.min(delta, 0.1);
  });
  return <primitive object={water} />;
}
