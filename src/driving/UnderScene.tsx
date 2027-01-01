import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, FogExp2, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { HemisphereLight, Scene, WebGLProgramParametersWithUniforms } from 'three';
import { createRng } from '../maths';
import { look, Surface } from '../three';
import type { Extra } from '../three';
import { fishOf } from '../three/life/fish';
import { herringShape, jellyfishShape, sealShape, whaleShape } from '../three/life/animals';
import { DOME_AFTER } from '../three/layers';
import { clock, netTexture, swimmer, tick, vec } from '../three/sea';
import { noiseTexture, rippleTexture } from '../three/textures';
import { useReducedMotion } from '../ui';
import { bedAt, BedHeights } from './bed';
import { fortress } from './fortress';
import { ship } from './ship';
import { boulder, chest, kelp, sunkenPlane, underQuays } from './sunken';
import { whaleTime } from './trip';
import type { Trip } from './trip';
import { WHALE_LONG, whaleAt } from './whale';
import { SKERRIES, SUNK, WRECK } from './world';

/** The fjord below the surface. It is only drawn while the camera is down there. */

/** The water by depth: at the surface, halfway and at the bed, and how far down the last one is. */
const WATER = { top: '#45988f', middle: '#18575f', deep: '#082c36', at: 24 } as const;
/** How thick the water is. */
const THICK = 0.0225;
const [TOP, MIDDLE, DEEP] = [new Color(WATER.top), new Color(WATER.middle), new Color(WATER.deep)];
/** The colour of the water at a height, below 0. The same as `water` in the shaders. */
function waterAt(y: number, into: Color): Color {
  const down = Math.min(1, Math.max(0, -y / WATER.at));
  return down < 0.45 ? into.copy(TOP).lerp(MIDDLE, down / 0.45) : into.copy(MIDDLE).lerp(DEEP, (down - 0.45) / 0.55);
}
/** Haze is mixed in after the film curve, and the water around everything before it. This is the same curve for the haze: three's ACES. */
function filmed(colour: Color): Color {
  const { r, g, b } = colour;
  const at = look.exposure / 0.6;
  const curve = (v: number): number => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  const [x, y, z] = [curve((0.59719 * r + 0.35458 * g + 0.04823 * b) * at), curve((0.076 * r + 0.90834 * g + 0.01566 * b) * at), curve((0.0284 * r + 0.13383 * g + 0.83777 * b) * at)];
  const kept = (v: number): number => Math.min(1, Math.max(0, v));
  return colour.setRGB(kept(1.60475 * x - 0.53108 * y - 0.07367 * z), kept(-0.10208 * x + 1.10813 * y - 0.00605 * z), kept(-0.00327 * x - 0.07276 * y + 1.07602 * z));
}
const LIGHT = /* glsl */ `
uniform sampler2D uNet;
uniform float uTime;
vec3 water(float y) {
  float down = clamp(-y / ${WATER.at.toFixed(1)}, 0.0, 1.0);
  return down < 0.45 ? mix(${vec(WATER.top)}, ${vec(WATER.middle)}, down / 0.45) : mix(${vec(WATER.middle)}, ${vec(WATER.deep)}, (down - 0.45) / 0.55);
}
/** The bright net that the waves above draw. */
float net(vec2 p) {
  float a = texture2D(uNet, p * 0.052 + uTime * vec2(0.0085, 0.006)).r;
  float b = texture2D(uNet, p * 0.064 + 0.4 - uTime * vec2(0.007, 0.0095)).r;
  float c = min(a, b);
  return c * c * c * c;
}
`;
const uniforms = () => ({ uNet: { value: netTexture() }, uTime: clock });

/** For what is made with \`Solid\` and has a \`sway\`: it moves with the water, and gets light through the waves. */
function wet(shader: WebGLProgramParametersWithUniforms, sand: boolean): void {
  Object.assign(shader.uniforms, uniforms());
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float sway;\nuniform float uTime;\nvarying vec3 vIn;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 in_ = vec4(position, 1.0);
      #ifdef USE_INSTANCING
      in_ = instanceMatrix * in_;
      #endif
      vIn = (modelMatrix * in_).xyz;
      transformed.x += sway * (0.8 * sin(uTime * 0.6 + vIn.x * 0.35 + position.y * 0.5) + 0.3 * sin(uTime * 1.3 + vIn.z + position.y));
      transformed.z += sway * 0.6 * cos(uTime * 0.5 + vIn.z * 0.3);`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vIn;\n${LIGHT}`)
    .replace('#include <normal_fragment_maps>', sand ? `
      // Ripples that the current has made in the sand.
      float bend_ = texture2D(uNoise, vAt.xz * 0.02).r * 9.0;
      relief += sin(vAt.z * 6.0 + vAt.x * 1.1 + bend_ * 2.6) * 0.022 * smoothstep(0.3, 0.6, texture2D(uNoise, vAt.zx * 0.03).a) * (1.0 - smoothstep(12.0, 34.0, length(vViewPosition)));
      #include <normal_fragment_maps>` : '#include <normal_fragment_maps>')
    .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float lit = net(vIn.xz + vIn.y * vec2(0.4, 0.2)) * smoothstep(-0.2, 0.75, vFacing.y) * exp(vIn.y * 0.055);
      gl_FragColor.rgb *= 1.0 + 2.6 * lit;
      gl_FragColor.rgb += ${vec('#bfeedd')} * lit * 0.1;`);
}
const BED: Extra = { key: 'bed', apply: (shader) => wet(shader, true) };
const WET: Extra = { key: 'wet', apply: (shader) => wet(shader, false) };

/** Metres in front of the camera that large things are left out of the picture, when they are between it and the submarine. */
const clear = { value: 0 };
const RUIN: Extra = {
  key: 'ruin',
  apply: (shader) => {
    wet(shader, false);
    shader.uniforms.uClear = clear;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uClear;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float near_ = 1.0 - smoothstep(uClear - 3.0, uClear, vViewPosition.z);
        float aside_ = length(vViewPosition.xy) / max(0.1, vViewPosition.z);
        // Always when it is right in front of the camera.
        float gone_ = max(near_ * (1.0 - smoothstep(0.3, 0.55, aside_)), 1.0 - smoothstep(1.5, 4.0, vViewPosition.z));
        if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < gone_) discard;`);
  },
};

const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Water in every direction, with shafts of light from above. */
const around = (): ShaderMaterial => new ShaderMaterial({
  uniforms: { ...uniforms(), uNoise: { value: noiseTexture() }, uSun: { value: new Vector3(...look.sunDirection).normalize() } },
  side: BackSide,
  depthWrite: false,
  vertexShader: /* glsl */ `
varying vec3 vWay;
void main() {
  vWay = position;
  vec4 at = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = at.xyww;
}`,
  fragmentShader: /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uSun;
varying vec3 vWay;
${LIGHT}
void main() {
  vec3 d = normalize(vWay);
  // Level with the camera it is the colour that everything far away gets.
  vec3 colour = water(cameraPosition.y - 1.5 + d.y * (d.y > 0.0 ? 20.0 : 3.0));
  float off = smoothstep(0.0, 0.3, abs(d.y));
  // The side of the sun is lighter.
  float side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSun.xz));
  colour *= mix(1.0, 0.92 + 0.3 * side * side, off);
  float turn = atan(d.z, d.x) + d.y * 0.35;
  float shaft = texture2D(uNoise, vec2(turn * 0.42 + uTime * 0.0016, 0.31 + uTime * 0.0021)).r * texture2D(uNoise, vec2(turn * 1.35 - uTime * 0.0023, 0.77)).r;
  colour += ${vec('#a9e6d4')} * smoothstep(0.2, 0.52, shaft) * smoothstep(0.0, 0.5, d.y) * exp(cameraPosition.y * 0.07) * 0.42 * (0.4 + side);
  gl_FragColor = vec4(colour, 1.0);
  ${OUT}
}`,
});

/** The surface seen from below: the sky in a bright window straight up, and a dark mirror around it. */
const ceiling = (): ShaderMaterial => new ShaderMaterial({
  uniforms: { ...uniforms(), uRipples: { value: rippleTexture() } },
  vertexShader: /* glsl */ `
varying vec3 vAt;
void main() {
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`,
  fragmentShader: /* glsl */ `
uniform sampler2D uRipples;
varying vec3 vAt;
${LIGHT}
void main() {
  vec3 way = vAt - cameraPosition;
  float far = length(way);
  vec2 p = vAt.xz;
  vec2 slope = texture2D(uRipples, p * 0.045 + uTime * vec2(0.008, 0.005)).rg + texture2D(uRipples, p * 0.13 - uTime * vec2(0.013, 0.009)).rg - 1.0;
  float up = way.y / far + dot(slope, normalize(way.xz + 1e-4)) * 0.2;
  float open_ = smoothstep(0.52, 0.72, up);
  vec3 sky = mix(${vec('#b9d3cf')}, ${vec('#ffe9c9')}, smoothstep(0.75, 1.0, up)) * (0.8 + 0.5 * slope.x);
  vec3 mirror = water(-7.0) * (0.9 + 0.7 * (slope.x + slope.y)) + ${vec('#c9f3e4')} * net(p * 1.6) * 0.5;
  vec3 colour = mix(mirror, sky, open_);
  float thick = ${(THICK * 0.8).toFixed(4)};
  colour = mix(water(cameraPosition.y - 1.5), colour, exp(-thick * thick * far * far));
  gl_FragColor = vec4(colour, 1.0);
  ${OUT}
}`,
});

/** Specks that hang in the water around the camera, so that one sees it move. */
const BOX = 26;
function specks(): Points<BufferGeometry, ShaderMaterial> {
  const rng = createRng('specks');
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(Float32Array.from({ length: 330 * 3 }, () => rng.next() * BOX), 3));
  const points = new Points(made, new ShaderMaterial({
    uniforms: { uTime: clock }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: /* glsl */ `
uniform float uTime;
varying float vSeen;
void main() {
  vec3 drift = vec3(uTime * 0.11, -uTime * 0.05, 0.3 * sin(uTime * 0.2 + position.x));
  vec3 at = mod(position + drift - cameraPosition + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)} + cameraPosition;
  vec4 seen = viewMatrix * vec4(at, 1.0);
  float far = -seen.z;
  vSeen = step(at.y, -0.2) * smoothstep(1.0, 3.0, far) * (1.0 - smoothstep(6.0, 13.0, far));
  gl_PointSize = clamp(26.0 / far, 1.5, 8.0);
  gl_Position = projectionMatrix * seen;
}`,
    fragmentShader: /* glsl */ `
varying float vSeen;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vec3(0.55, 0.8, 0.74), 0.32 * vSeen * (1.0 - smoothstep(0.2, 1.0, r)));
}`,
  }));
  points.frustumCulled = false;
  return points;
}

/** Air that seeps from what lies on the bed, and shows from afar where it is. */
function streams(): Points<BufferGeometry, ShaderMaterial> {
  const rng = createRng('streams');
  const each = 34;
  const from: number[] = [];
  const own: number[] = [];
  for (const { x, z } of Object.values(SUNK)) {
    for (let i = 0; i < each; i += 1) {
      from.push(x + (rng.next() - 0.5) * 0.5 + 1, bedAt(x, z) + 0.8, z + (rng.next() - 0.5) * 0.5);
      own.push(rng.next(), 0.5 + rng.next());
    }
  }
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(new Float32Array(from), 3));
  made.setAttribute('own', new BufferAttribute(new Float32Array(own), 2));
  const points = new Points(made, new ShaderMaterial({
    uniforms: { uTime: clock }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
uniform float uTime;
attribute vec2 own;
varying float vSeen;
void main() {
  float up = fract(own.x + uTime * 0.075 * (0.85 + own.y * 0.2));
  vec3 at = position;
  at.y = mix(position.y, 0.0, up);
  at.x += (0.12 + up * 0.5) * sin(uTime * 2.0 * own.y + own.x * 40.0 + up * 9.0);
  at.z += (0.12 + up * 0.5) * cos(uTime * 1.7 * own.y + own.x * 60.0 + up * 8.0);
  vec4 seen = viewMatrix * vec4(at, 1.0);
  float far = -seen.z;
  vSeen = exp(-${(THICK * 0.75).toFixed(4)} * ${(THICK * 0.75).toFixed(4)} * far * far);
  gl_PointSize = clamp((130.0 + 170.0 * up) * own.y / far, 1.5, 46.0);
  gl_Position = projectionMatrix * seen;
}`,
    fragmentShader: /* glsl */ `
varying float vSeen;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  float shine = smoothstep(0.45, 0.0, length(p + vec2(0.3, 0.38)));
  float rim = smoothstep(0.55, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r));
  gl_FragColor = vec4(vec3(0.72, 0.93, 0.89), vSeen * (0.12 + 0.6 * rim + 0.8 * shine));
}`,
  }));
  points.frustumCulled = false;
  return points;
}

/** Only this much of the bed is made, around the camera: metres to each side, and between two points of it. It moves this many metres at a time. */
const PATCH = { reach: 84, step: 3, leap: 12 } as const;
const ACROSS = (PATCH.reach * 2) / PATCH.step + 1;
/** The plants and stones stand one in each square of this size. */
const PLOT = 7;
/** How far around each thing to find nothing is sown. */
const BARE: Readonly<Record<keyof typeof SUNK, number>> = { plane: 7, chest: 7, ship: 23, fortress: 32 };
const MOST = { kelp: 80, stones: 110 } as const;

function emptyBed(): BufferGeometry {
  const made = new BufferGeometry();
  const count = ACROSS * ACROSS;
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['finish', 3], ['sway', 1]] as const) made.setAttribute(name, new BufferAttribute(new Float32Array(count * size), size));
  const index: number[] = [];
  for (let j = 0; j + 1 < ACROSS; j += 1) {
    for (let i = 0; i + 1 < ACROSS; i += 1) {
      const at = j * ACROSS + i;
      index.push(at, at + ACROSS, at + 1, at + 1, at + ACROSS, at + ACROSS + 1);
    }
  }
  return made.setIndex(index);
}

const [SAND_LIGHT, SAND_DARK, ROCK] = [new Color('#a8966f'), new Color('#6f6a4c'), new Color('#4b4840')];
/** Lays the bed around a place, and sows what grows there. The same place always gets the same. */
function lay(ground: BedHeights, bed: BufferGeometry, plants: InstancedMesh, stones: InstancedMesh, middleX: number, middleZ: number): void {
  const [position, normal, colour, own] = ['position', 'normal', 'color', 'finish'].map((name) => bed.getAttribute(name) as BufferAttribute) as [BufferAttribute, BufferAttribute, BufferAttribute, BufferAttribute];
  const wide = ACROSS + 2;
  const [fromX, fromZ] = [middleX - PATCH.reach, middleZ - PATCH.reach];
  const heights = ground.moveTo(fromX - PATCH.step, fromZ - PATCH.step);
  const [facing, paint] = [new Vector3(), new Color()];
  for (let j = 0; j < ACROSS; j += 1) {
    for (let i = 0; i < ACROSS; i += 1) {
      const at = (j + 1) * wide + i + 1;
      const [x, z, to] = [fromX + i * PATCH.step, fromZ + j * PATCH.step, j * ACROSS + i];
      position.setXYZ(to, x, heights[at]!, z);
      facing.set(heights[at - 1]! - heights[at + 1]!, PATCH.step * 2, heights[at - wide]! - heights[at + wide]!).normalize();
      normal.setXYZ(to, facing.x, facing.y, facing.z);
      const patch = 0.5 + 0.5 * Math.sin(x * 0.09 + 2 * Math.sin(z * 0.05)) * Math.sin(z * 0.08 + 1);
      paint.copy(SAND_LIGHT).lerp(SAND_DARK, patch).lerp(ROCK, Math.min(1, Math.max(0, (0.9 - facing.y) * 7)));
      colour.setXYZ(to, paint.r, paint.g, paint.b);
      own.setXYZ(to, 0.95, 0, 0.35);
    }
  }
  for (const one of [position, normal, colour, own]) one.needsUpdate = true;
  const thing = new Object3D();
  let [grown, laid] = [0, 0];
  const plots = Math.ceil(PATCH.reach / PLOT);
  const [plotX, plotZ] = [Math.round(middleX / PLOT), Math.round(middleZ / PLOT)];
  for (let j = plotZ - plots; j <= plotZ + plots; j += 1) {
    for (let i = plotX - plots; i <= plotX + plots; i += 1) {
      if (Math.hypot(i - plotX, j - plotZ) > plots) continue;
      const { next } = createRng(`bed ${i} ${j}`);
      const [x, z] = [(i + next() - 0.5) * PLOT, (j + next() - 0.5) * PLOT];
      // Nothing on top of what there is to find.
      if (Object.entries(SUNK).some(([what, one]) => Math.hypot(one.x - x, one.z - z) < BARE[what as keyof typeof SUNK])) continue;
      const y = bedAt(x, z);
      // Kelp needs light, and grows close together in some places.
      const grove = Math.sin(x * 0.06 + 1) * Math.sin(z * 0.07) + (y + 17) * 0.09;
      const kind = next();
      if (kind < 0.25 + grove * 0.6 && y < -4.5 && grown < MOST.kelp) {
        const size = Math.min(1.5, 0.75 + next() * 0.8, (-y - 1) / 5);
        thing.position.set(x, y, z);
        thing.rotation.set(0, next() * 6.3, 0);
        thing.scale.set(size, size * (0.85 + next() * 0.5), size);
        thing.updateMatrix();
        plants.setMatrixAt(grown++, thing.matrix);
      } else if (kind > 0.68 && laid < MOST.stones) {
        const size = 0.5 + next() ** 3 * 4.2;
        thing.position.set(x, y - size * 0.12, z);
        thing.rotation.set((next() - 0.5) * 0.4, next() * 6.3, (next() - 0.5) * 0.4);
        thing.scale.set(size, size * (0.6 + next() * 0.5), size * (0.8 + next() * 0.4));
        thing.updateMatrix();
        stones.setMatrixAt(laid++, thing.matrix);
      }
    }
  }
  [plants.count, stones.count] = [grown, laid];
  for (const one of [plants, stones]) one.instanceMatrix.needsUpdate = true;
}

function Bed() {
  const bed = useMemo(() => emptyBed(), []);
  const [grows, lies] = useMemo(() => [kelp(), boulder()], []);
  useEffect(() => () => [bed, grows, lies].forEach((one) => one.dispose()), [bed, grows, lies]);
  const plants = useRef<InstancedMesh>(null);
  const stones = useRef<InstancedMesh>(null);
  const laid = useRef('');
  const ground = useMemo(() => new BedHeights(ACROSS + 2, PATCH.step), []);
  const shape = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    if (camera.position.y > 3) return;
    const [x, z] = [camera.position.x, camera.position.z].map((v) => Math.round(v / PATCH.leap) * PATCH.leap) as [number, number];
    const key = `${x} ${z}`;
    if (key === laid.current) return;
    laid.current = key;
    lay(ground, shape.current!.geometry, plants.current!, stones.current!, x, z);
  });
  return (
    <>
      <mesh ref={shape} geometry={bed} frustumCulled={false}><Surface extra={BED} /></mesh>
      <instancedMesh ref={plants} args={[grows, undefined, MOST.kelp]} frustumCulled={false}><Surface extra={WET} side={DoubleSide} /></instancedMesh>
      <instancedMesh ref={stones} args={[lies, undefined, MOST.stones]} frustumCulled={false}><Surface extra={WET} /></instancedMesh>
    </>
  );
}

/** Further away than this the water hides everything. */
const HIDDEN = 125;
function Sunk({ make, x, z, heading, up = 0, extra = WET }: { make: () => BufferGeometry; x: number; z: number; heading: number; up?: number; extra?: Extra }) {
  const geometry = useMemo(() => make(), [make]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const mesh = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    mesh.current!.visible = Math.hypot(camera.position.x - x, camera.position.z - z) < HIDDEN;
  });
  return <mesh ref={mesh} geometry={geometry} position={[x, bedAt(x, z) + up, z]} rotation-y={heading}><Surface extra={extra} side={DoubleSide} /></mesh>;
}

const HERRINGS = 90;
/** Where shoals go round, how wide, and how deep. */
const SHOALS = [{ x: -20, z: -118, wide: 13, y: -8 }, { x: 70, z: -96, wide: 11, y: -11 }, { x: -96, z: -78, wide: 14, y: -9 }, { x: SUNK.fortress.x, z: SUNK.fortress.z, wide: 9, y: -13 }] as const;
/** A shoal that goes round, and opens for what comes too close. */
function Shoal({ trip, x, z, wide, y }: (typeof SHOALS)[number] & { trip: RefObject<Trip> }) {
  const skin = useMemo(() => swimmer({}), []);
  useEffect(() => () => skin.material.dispose(), [skin]);
  const mesh = useRef<InstancedMesh>(null);
  const own = useMemo(() => {
    const { next } = createRng(`shoal ${x}`);
    return { fish: Array.from({ length: HERRINGS }, () => ({ turn: next() ** 1.5 * 2.3, out: (next() + next() - 1) * 3.2, up: (next() + next() - 1) * 2.2, long: 0.75 + next() * 0.35 })), thing: new Object3D() };
  }, [x]);
  useFrame(({ camera }) => {
    const shown = camera.position.y < 0 && Math.hypot(camera.position.x - x, camera.position.z - z) < 75;
    mesh.current!.visible = shown;
    if (!shown) return;
    const { hull, level } = trip.current;
    const t = clock.value;
    own.fish.forEach(({ turn, out, up, long }, i) => {
      const angle = t * 0.12 - turn;
      const far = wide + out + Math.sin(t * 0.4 + i) * 0.3 + Math.sin(angle * 3) * 1.5;
      let [atX, atY, atZ] = [x + Math.cos(angle) * far, y + up + Math.sin(angle * 2 + 1) * 1.5, z - Math.sin(angle) * far];
      const [dx, dy, dz] = [atX - hull.x, atY - level.y, atZ - hull.z];
      const away = Math.hypot(dx, dy, dz) || 1;
      const push = Math.max(0, 7.5 - away) / away;
      [atX, atY, atZ] = [atX + dx * push, Math.min(-1, atY + dy * push * 0.6), atZ + dz * push];
      own.thing.position.set(atX, atY, atZ);
      own.thing.rotation.set(0, angle + Math.PI / 2, Math.sin(t * 0.7 + i) * 0.08);
      own.thing.scale.setScalar(long);
      own.thing.updateMatrix();
      mesh.current!.setMatrixAt(i, own.thing.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
    beat(skin, t * 11);
  });
  return <instancedMesh ref={mesh} args={[herringShape(), skin.material, HERRINGS]} frustumCulled={false} />;
}
function beat(skin: { beat: { value: number } }, now: number): void {
  skin.beat.value = now;
}

/** Those that swim alone: round what, how far from it, how deep, seconds for a round, and how long they are. */
const LONERS = [
  { x: WRECK.x, z: WRECK.z, wide: 19, y: -9, round: 62, long: 1.7, seal: false }, { x: SUNK.plane.x, z: SUNK.plane.z, wide: 7, y: -18.5, round: 48, long: 1.3, seal: false },
  { x: SKERRIES[1]!.x, z: SKERRIES[1]!.z, wide: 20, y: -6, round: 26, long: 2, seal: true }, { x: SKERRIES[1]!.x + 5, z: SKERRIES[1]!.z - 4, wide: 25, y: -10, round: -34, long: 1.8, seal: true },
  { x: SUNK.ship.x, z: SUNK.ship.z, wide: 24, y: -15, round: 70, long: 1.5, seal: false },
  { x: SUNK.chest.x, z: SUNK.chest.z, wide: 9, y: -17, round: -55, long: 1.4, seal: false },
] as const;
function Loner({ x, z, wide, y, round, long, seal }: (typeof LONERS)[number]) {
  const skin = useMemo(() => swimmer({ upDown: seal }), [seal]);
  const geometry = useMemo(() => (seal ? sealShape() : fishOf(12, 0)), [seal]);
  useEffect(() => () => skin.material.dispose(), [skin]);
  const place = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    if (camera.position.y >= 0) return;
    const t = clock.value;
    const angle = (t / round) * Math.PI * 2;
    const far = wide + Math.sin(angle * 3) * 1.6;
    place.current!.position.set(x + Math.cos(angle) * far, y + Math.sin(angle * 2) * (seal ? 3 : 1), z - Math.sin(angle) * far);
    place.current!.rotation.set(seal ? Math.sin(t * 0.3) * 0.7 : 0, angle + (round > 0 ? Math.PI / 2 : -Math.PI / 2), Math.cos(angle * 2) * (seal ? 0.3 : 0.08), 'YXZ');
    beat(skin, t * (seal ? 4.5 : 5));
  });
  return <mesh ref={place} geometry={geometry} material={skin.material} scale={long} />;
}

/** Metres it keeps from the submarine. */
const SHY = 13;
/** The humpback whale. It swims by time, as `trip.ts` knows it, and gives way to who comes close. */
function Whale({ trip }: { trip: RefObject<Trip> }) {
  const skin = useMemo(() => swimmer({ upDown: true }), []);
  useEffect(() => () => skin.material.dispose(), [skin]);
  const place = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    if (camera.position.y >= 0) return;
    const { hull, level } = trip.current;
    const { x, y, z, heading, tilt } = whaleAt(whaleTime(trip.current));
    const [dx, dy, dz] = [x - hull.x, y - level.y, z - hull.z];
    const away = Math.hypot(dx, dy, dz) || 1;
    const push = Math.max(0, SHY - away) / away;
    const atX = x + dx * push;
    const atZ = z + dz * push;
    place.current!.position.set(atX, Math.min(-3, Math.max(bedAt(atX, atZ) + 3, y + dy * push)), atZ);
    place.current!.rotation.set(0, heading - Math.PI / 2, tilt, 'YXZ');
    beat(skin, clock.value * 1.5);
  });
  return <mesh ref={place} geometry={whaleShape()} material={skin.material} scale={WHALE_LONG} />;
}

const JELLIES = [[8, -5, -118], [12, -7, -121], [-44, -4, -88], [58, -6, -128], [-110, -5, -98]] as const;
function Jellies() {
  const all = useRef<Group>(null);
  useFrame(({ camera }) => {
    if (camera.position.y >= 0) return;
    all.current!.children.forEach((one, i) => {
      const t = clock.value * 0.9 + i * 2;
      one.position.y = JELLIES[i]![1] + Math.sin(t * 0.4) * 0.8;
      const pulse = 0.06 * Math.sin(t * 2);
      one.scale.set(1.5 * (1 + pulse), 1.5 * (1 - pulse), 1.5 * (1 + pulse));
    });
  });
  return (
    <group ref={all}>
      {JELLIES.map(([x, y, z]) => (
        <mesh key={x} geometry={jellyfishShape()} position={[x, y, z]}>
          <meshStandardMaterial vertexColors roughness={0.3} transparent opacity={0.72} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

/** What the light is above the sea, to be put back. */
function sunIn(scene: Scene): DirectionalLight | undefined {
  return scene.getObjectsByProperty('isDirectionalLight', true).find((one): one is DirectionalLight => one instanceof DirectionalLight && one.castShadow);
}

/** Draws the sea from below when the camera is under water. Give it to a scene with something that dives. */
export function UnderWater({ trip, dry }: { trip: RefObject<Trip>; /** What stands on land, and is not seen from down there. */ dry: RefObject<Group | null> }) {
  const calm = useReducedMotion();
  const middle = useMemo(() => new Vector3(), []);
  const all = useRef<Group>(null);
  const roof = useRef<Mesh>(null);
  const fill = useRef<HemisphereLight>(null);
  const above = useRef<DirectionalLight>(null);
  const sun = useRef<DirectionalLight>(undefined);
  const made = useMemo(() => {
    const dome = new Mesh(new SphereGeometry(10, 24, 16), around());
    dome.frustumCulled = false;
    dome.renderOrder = DOME_AFTER;
    return { dome, surface: new Mesh(new PlaneGeometry(3000, 3000).rotateX(Math.PI / 2), ceiling()), specks: specks(), streams: streams() };
  }, []);
  useEffect(() => () => {
    for (const one of [made.dome, made.surface, made.specks, made.streams]) {
      one.geometry.dispose();
      one.material.dispose();
    }
  }, [made]);
  useFrame(({ scene, camera }, delta) => {
    if (!calm) tick(Math.min(delta, 0.1));
    const under = camera.position.y < 0;
    if (under !== all.current!.visible || under) {
      sun.current ??= sunIn(scene);
      light(scene, sun.current, under, camera.position.y, fill.current!, above.current!);
    }
    all.current!.visible = under;
    const { hull, level } = trip.current;
    clear.value = camera.position.distanceTo(middle.set(hull.x, level.y, hull.z)) - 5.5;
    dry.current!.visible = !under;
    if (under) roof.current!.position.set(camera.position.x, -0.04, camera.position.z);
  });
  return (
    <>
      {/* Always there, because a scene that gets another light has to be prepared again. */}
      <hemisphereLight ref={fill} args={['#a6e4d6', '#1d4a4c', 0]} />
      <directionalLight ref={above} position={[-9, 30, -6]} color="#c8f2e2" intensity={0} />
      <group ref={all} visible={false}>
        <primitive object={made.dome} />
        <primitive object={made.surface} ref={roof} />
        <primitive object={made.specks} />
        <primitive object={made.streams} />
        <Bed />
        <UnderQuays />
        <Sunk make={sunkenPlane} {...SUNK.plane} up={-0.1} />
        <Sunk make={chest} {...SUNK.chest} />
        <Sunk make={ship} extra={RUIN} {...SUNK.ship} />
        <Sunk make={fortress} extra={RUIN} {...SUNK.fortress} />
        <Whale trip={trip} />
        {SHOALS.map((shoal) => <Shoal key={shoal.x} trip={trip} {...shoal} />)}
        {LONERS.map((one) => <Loner key={`${one.x} ${one.wide}`} {...one} />)}
        <Jellies />
      </group>
    </>
  );
}

function UnderQuays() {
  const geometry = useMemo(() => underQuays(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}><Surface /></mesh>;
}

/** From the light of the evening to that of the sea, or back. */
function light(scene: Scene, sun: DirectionalLight | undefined, under: boolean, y: number, fill: HemisphereLight, above: DirectionalLight): void {
  const fog = scene.fog as FogExp2 | null;
  if (!fog) return;
  if (under) filmed(waterAt(y - 1.5, fog.color));
  else fog.color.set(look.haze.colour);
  fog.density = under ? THICK : look.haze.density;
  const left = Math.exp(Math.min(0, y) * 0.028);
  if (sun) sun.intensity = under ? 0 : look.sun.strength;
  fill.intensity = under ? 2.3 * left : 0;
  above.intensity = under ? 2.1 * left : 0;
  scene.environmentIntensity = under ? 0.18 : look.skyLight;
}
