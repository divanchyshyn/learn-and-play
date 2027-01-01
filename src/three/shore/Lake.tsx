import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Color, Mesh, Points, ShaderMaterial, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { useReducedMotion } from '../../ui/useReducedMotion';
import { Glow } from '../harbour/Lamps';
import { UNMIRRORED } from '../layers';
import { look } from '../look';
import { once } from '../once';
import { Solid } from '../solid';
import { Surface } from '../surface';
import { noiseTexture, rippleTexture } from '../textures';
import { dam, LANDS, surface, water } from './dam';

/** The lake in the mountains, with its dam and the water that falls from it. Four draw calls, and the lamps. */

const SEEN = /* glsl */ `
  float haze = 1.0 - exp(-uHazeDensity * uHazeDensity * far * far);
`;
const LAKE_VERTEX = /* glsl */ `
varying vec3 vAt;
void main() {
  vAt = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
/** It mirrors only the sky, and the dark slopes around it. A true mirror would draw everything once more. */
const LAKE_FRAGMENT = /* glsl */ `
uniform sampler2D uRipples;
uniform sampler2D uNoise;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uHaze;
uniform float uHazeDensity;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uSunDirection;
uniform vec3 uSunColour;
varying vec3 vAt;
void main() {
  vec3 toEye = cameraPosition - vAt;
  float far = length(toEye);
  vec3 eye = toEye / far;
  vec2 p = vAt.xz;
  vec2 slow = texture2D(uRipples, p * 0.024 + uTime * vec2(0.004, 0.003)).rg - 0.5;
  vec2 small = texture2D(uRipples, p * vec2(0.13, 0.16) + slow * 0.1 + uTime * vec2(-0.012, 0.014)).rg - 0.5;
  float gust = smoothstep(0.3, 0.75, texture2D(uNoise, p * 0.011 + uTime * 0.0012).r);
  vec2 slope = slow * 0.35 + small * (0.12 + 0.4 * gust);
  vec3 n = normalize(vec3(slope.x * 0.3, 1.0, slope.y * 0.3));
  vec3 back = reflect(-eye, n);
  float side = 0.5 + 0.5 * dot(normalize(back.xz + 1e-4), normalize(uSunDirection.xz));
  vec3 sky = mix(mix(uHorizon, uZenith, 0.42), uHorizon, side);
  sky = mix(sky, uZenith, smoothstep(0.05, 0.62, back.y));
  // The slopes around it stand in the mirror, highest where the mountain is.
  float ridge = 0.13 + 0.09 * texture2D(uNoise, vec2(atan(back.z, back.x) * 0.35, 0.3)).r;
  sky = mix(vec3(0.045, 0.055, 0.05) + uHorizon * 0.05, sky, smoothstep(ridge - 0.05, ridge + 0.05, back.y));
  float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, eye), 0.02), 4.2);
  vec3 colour = mix(uDeep * (0.9 + 1.6 * max(slope.x + slope.y, 0.0)), sky, min(fresnel, 0.8));
  float glint = pow(max(dot(normalize(vec3(slope.x * 0.6, 1.0, slope.y * 0.6)), normalize(eye + uSunDirection)), 0.0), 420.0);
  colour += uSunColour * glint;
  ${SEEN}
  gl_FragColor = vec4(mix(colour, uHaze, haze), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const FALL_VERTEX = /* glsl */ `
attribute vec4 flow;
varying vec4 vFlow;
varying vec3 vAt;
void main() {
  vFlow = flow;
  vAt = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const FALL_FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
uniform vec3 uFoam;
uniform vec3 uDeep;
uniform vec3 uHaze;
uniform float uHazeDensity;
varying vec4 vFlow;
varying vec3 vAt;
void main() {
  float far = distance(cameraPosition, vAt);
  float fast = vFlow.w;
  float along = vFlow.x;
  float across = vAt.x - vAt.z * 0.2;
  // Long threads that run with the water, and clumps that come loose from them.
  float threads = texture2D(uNoise, vec2(across * 0.16, along * 0.018 - uTime * 0.16 * fast)).g;
  float clumps = texture2D(uNoise, vec2(across * 0.07 + 0.4, along * 0.045 - uTime * 0.42 * fast)).r;
  float lace = threads * 0.6 + clumps * 0.5;
  float white = smoothstep(0.82 - vFlow.z * 0.62, 1.1 - vFlow.z * 0.5, lace);
  float edge = 1.0 - smoothstep(0.62, 1.0, abs(vFlow.y) + (clumps - 0.5) * 0.5);
  vec3 colour = mix(uDeep * 1.5, uFoam * (0.62 + 0.5 * threads), white);
  ${SEEN}
  gl_FragColor = vec4(mix(colour, uHaze, haze), edge * mix(0.8, 0.97, white));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const PUFFS = 26;
const MIST_VERTEX = /* glsl */ `
attribute vec3 born;
uniform float uTime;
uniform vec2 uSize;
varying float vThick;
varying float vFar;
void main() {
  float age = fract(born.x + uTime / 5.5);
  vec3 at = position + vec3(cos(born.y * 6.283), 0.0, sin(born.y * 6.283)) * (2.0 + age * 7.0) * born.z;
  at.y += age * (9.0 - age * 3.5) * born.z;
  vec4 seen = modelViewMatrix * vec4(at, 1.0);
  vFar = -seen.z;
  vThick = smoothstep(0.0, 0.15, age) * (1.0 - age) * born.z;
  gl_Position = projectionMatrix * seen;
  gl_PointSize = min((5.0 + age * 9.0) * projectionMatrix[1][1] * uSize.y * 0.5 / max(vFar, 1.0), uSize.y * 0.5);
}
`;
const MIST_FRAGMENT = /* glsl */ `
uniform vec3 uColour;
varying float vThick;
varying float vFar;
void main() {
  float away = length(gl_PointCoord - 0.5) * 2.0;
  // It opens up in front of the camera.
  gl_FragColor = vec4(uColour, vThick * 0.3 * smoothstep(1.0, 0.0, away) * smoothstep(4.0, 22.0, vFar));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const build = once(() => {
  const solid = new Solid();
  const lamps = dam(solid);
  const lands = LANDS().flatMap(({ at, much }) => Array.from({ length: Math.round(PUFFS * much) }, (_, i) => ({ at, born: [(i * 0.618) % 1, (i * 0.381) % 1, much * (0.75 + ((i * 0.27) % 1) * 0.5)] })));
  const mist = new BufferGeometry();
  mist.setAttribute('position', new BufferAttribute(new Float32Array(lands.flatMap(({ at }) => at)), 3));
  mist.setAttribute('born', new BufferAttribute(new Float32Array(lands.flatMap(({ born }) => born)), 3));
  return { lamps, dam: solid.build(), lake: surface(), falls: mergeGeometries(water()), mist };
});

export function Lake() {
  const calm = useReducedMotion();
  const made = useMemo(() => {
    const shapes = build();
    const time = { value: 20 };
    const shared = { uNoise: { value: noiseTexture() }, uTime: time, uHaze: { value: new Color(look.haze.colour) }, uHazeDensity: { value: look.haze.density }, uDeep: { value: new Color('#0e3440') } };
    const lake = new Mesh(shapes.lake, new ShaderMaterial({
      vertexShader: LAKE_VERTEX, fragmentShader: LAKE_FRAGMENT,
      uniforms: {
        ...shared, uRipples: { value: rippleTexture() }, uHorizon: { value: new Color(look.sky.horizon) }, uZenith: { value: new Color(look.sky.zenith) },
        uSunDirection: { value: new Vector3(...look.sunDirection).normalize() }, uSunColour: { value: new Color(look.sun.colour).multiplyScalar(look.sun.disc * 0.12) },
      },
    }));
    const falls = new Mesh(shapes.falls, new ShaderMaterial({ vertexShader: FALL_VERTEX, fragmentShader: FALL_FRAGMENT, transparent: true, depthWrite: false, side: 2, uniforms: { ...shared, uFoam: { value: new Color('#e9e4dc') } } }));
    const size = new Vector2(1, 1);
    const mist = new Points(shapes.mist, new ShaderMaterial({ vertexShader: MIST_VERTEX, fragmentShader: MIST_FRAGMENT, transparent: true, depthWrite: false, uniforms: { uTime: time, uSize: { value: size }, uColour: { value: new Color('#e6dcd2') } } }));
    mist.onBeforeRender = (gl) => { gl.getDrawingBufferSize(size); };
    mist.renderOrder = 1;
    for (const one of [lake, falls, mist]) {
      one.layers.set(UNMIRRORED);
      one.geometry.computeBoundingSphere();
    }
    mist.geometry.boundingSphere!.radius += 16;
    return { ...shapes, time, parts: [lake, falls, mist] };
  }, []);
  useEffect(() => () => {
    made.dam.dispose();
    for (const one of made.parts) {
      one.geometry.dispose();
      one.material.dispose();
    }
  }, [made]);
  useFrame((_, delta) => {
    if (!calm) made.time.value += Math.min(delta, 0.1);
  });
  return (
    <>
      <mesh geometry={made.dam}><Surface /></mesh>
      <Glow lamps={made.lamps} size={7} />
      {made.parts.map((one, i) => <primitive key={i} object={one} />)}
    </>
  );
}
