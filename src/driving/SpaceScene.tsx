import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BackSide, Color, DirectionalLight, Mesh, ShaderMaterial, SphereGeometry, Vector2, Vector3 } from 'three';
import type { Scene } from 'three';
import { look } from '../three';
import { UNMIRRORED } from '../three/layers';
import { noiseTexture } from '../three/textures';
import { clock } from '../three/sea';
import { airAt, curtain, heightOver, isGone, toward, wayUp } from './space';

/** The Earth seen from far above, the black sky and the stars. It is painted on a sphere around the camera, because the Earth is far too large to be built. */

/** Metres from the camera. Further than the rocket, and nearer than everything that is left below. */
const AROUND = 160;
/** Higher up nothing is left below, and it goes this many times as far away, behind what is in orbit. */
const FURTHER = { from: 3000, times: 8 } as const;
/** Larger than it is, so that its craters can be seen. In radians from its middle to its edge. */
const MOON = { at: toward(50, -33), size: 0.052 } as const;
/** How far the Earth moves below for each metre sideways, in radians. */
const OVER = 0.0006;
const COMET = toward(350, -20);
const VERTEX = /* glsl */ `
uniform float uFar;
varying vec3 vWay;
void main() {
  vWay = position;
  gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * uFar, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
uniform float uShow;
/** How high it is, in radii of the Earth, and how much air is left above. */
uniform float uHigh;
uniform float uAir;
uniform vec3 uSun;
/** Where the Earth is lit from: a little higher than the sun, so that most of it is in daylight. */
uniform vec3 uDay;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uHaze;
uniform vec3 uSunColour;
uniform vec3 uMoon;
/** How far it has flown over the Earth. */
uniform vec2 uOver;
uniform float uMoonSize;
uniform vec3 uComet;
/** The northern lights: how much, and the slopes up to their lower and upper edge. */
uniform vec3 uCurtain;
varying vec3 vWay;

const vec3 BLUE = vec3(0.16, 0.42, 1.0);

float chance(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
/** One star in some of the cells of a grid, as large as a pixel or two. The pixel is measured outside: what is measured after a return or inside an if is wrong on many phones. */
float stars(vec3 d, float cells, float few, float pixel) {
  vec3 q = d * cells;
  vec3 cell = floor(q);
  float luck = chance(cell);
  vec3 at = 0.25 + 0.5 * vec3(chance(cell + 17.0), chance(cell + 41.0), chance(cell + 73.0));
  float size = clamp(pixel * cells * 0.9, 0.05, 0.24);
  float bright = (luck - few) / (1.0 - few);
  return step(few, luck) * (1.0 - smoothstep(size * 0.2, size, length(q - cell - at))) * (0.25 + bright * bright * 2.2);
}
float cloudAt(vec2 p) {
  p += uTime * vec2(0.00035, 0.0001);
  vec2 bent = p + (texture2D(uNoise, p * 0.7 + 0.2).ra - 0.5) * 0.16;
  float body = texture2D(uNoise, bent * 1.1).a * 0.5 + texture2D(uNoise, bent * 3.7 + 0.3).r * 0.3 + texture2D(uNoise, bent * 13.0 + 0.6).r * 0.14 + texture2D(uNoise, bent * 47.0).r * 0.1;
  return smoothstep(0.5, 0.74, body);
}
/** How bright the comet is here: a small head, and a tail that the sun blows away from it. */
vec3 comet(vec3 d) {
  vec3 away = normalize(uComet * dot(uComet, uSun) - uSun);
  vec3 off = d - uComet;
  float along = dot(off, away);
  float aside = dot(off, normalize(cross(uComet, away)));
  float ahead = step(0.0, dot(d, uComet));
  float head = exp(-dot(off, off) * 26000.0) * 2.2 + exp(-dot(off, off) * 1800.0) * 0.35;
  float t = max(along, 0.0);
  float gas = exp(-t * 7.0) * exp(-pow(aside / (0.004 + 0.035 * t), 2.0)) * 0.5;
  // The dust bends a little to one side.
  float bent = aside - 0.9 * t * t;
  float dust = exp(-t * 9.0) * exp(-pow(bent / (0.005 + 0.11 * t), 2.0)) * 0.38;
  float begun = smoothstep(-0.006, 0.004, along);
  return ahead * (vec3(0.9, 0.97, 1.0) * head + (vec3(0.35, 0.6, 1.0) * gas + vec3(1.0, 0.86, 0.66) * dust) * begun);
}
/** The northern lights, as curtains that hang all around, with folds, rays that wander along them, and gaps. Green below and red on top. */
vec3 curtains(vec3 d) {
  float level = max(length(d.xz), 1e-3);
  vec2 a = d.xz / level;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    vec2 q = a * (0.34 + 0.13 * k) + vec2(0.37 * k, uTime * (0.0016 + 0.0007 * k));
    float fold = textureLod(uNoise, q, 0.0).r;
    // Nearer and further away along its folds.
    float h = (d.y / level * (0.72 + 0.85 * fold + 0.3 * k) - uCurtain.y) / (uCurtain.z - uCurtain.y);
    if (h <= 0.0 || h >= 1.0) continue;
    float gaps = smoothstep(0.36, 0.62, textureLod(uNoise, a * 0.21 + vec2(0.6 + 0.31 * k, uTime * 0.0009), 0.0).a);
    float rays = textureLod(uNoise, a * 1.7 + fold * 0.5 + vec2(uTime * 0.004, k), 0.0).r * 0.65 + textureLod(uNoise, a * 5.1 + fold - vec2(0.0, uTime * 0.006), 0.0).r * 0.35;
    rays = smoothstep(0.3, 0.72, rays);
    float body = smoothstep(0.0, 0.1, h) * (exp(-h * 5.0) * 1.1 + 0.4 * rays * (1.0 - h)) * (0.35 + rays);
    sum += mix(vec3(0.1, 1.0, 0.45), vec3(0.75, 0.12, 0.5), smoothstep(0.22, 0.75, h)) * body * gaps * smoothstep(1.0, 0.7, h);
  }
  return sum * uCurtain.x;
}
/** The moon as a ball with seas and craters. Its edge is in w. */
vec4 moon(vec3 d, float pixel) {
  vec3 side = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(side, uMoon);
  vec2 p = vec2(dot(d, side), dot(d, up)) / uMoonSize;
  float r = length(p);
  float soft = pixel / uMoonSize;
  float body = (1.0 - smoothstep(1.0 - soft, 1.0 + soft, r)) * step(0.0, dot(d, uMoon));
  float deep = sqrt(max(0.0, 1.0 - min(r * r, 1.0)));
  vec3 n = normalize(side * p.x + up * p.y - uMoon * deep);
  vec2 q = p / (0.55 + 0.45 * deep);
  float seas = smoothstep(0.42, 0.62, textureLod(uNoise, q * 0.16 + 0.31, 0.0).r);
  float rough = textureLod(uNoise, q * 0.5 + 0.1, 0.0).r;
  float pale = 0.0;
  vec2 slope = vec2(0.0);
  // Three sizes of craters, each with a bright edge and a shadow inside.
  for (int i = 0; i < 3; i++) {
    float cells = i == 0 ? 2.6 : i == 1 ? 5.3 : 11.0;
    vec2 c = q * cells + float(i) * 7.3;
    vec2 cell = floor(c);
    vec3 luck = vec3(chance(vec3(cell, 3.0)), chance(vec3(cell, 19.0)), chance(vec3(cell, 47.0)));
    vec2 off = c - cell - 0.5 - (luck.xy - 0.5) * 0.3;
    float size = 0.14 + 0.2 * luck.z;
    float at = length(off) / size;
    float ring = exp(-pow((at - 1.0) * 4.0, 2.0)) * step(0.35, luck.x);
    slope += (off / max(length(off), 1e-4)) * ring * sign(at - 1.0) * 0.5;
    pale += ring * 0.1 + step(0.93, luck.y) * exp(-at * 0.9) * 0.25;
  }
  vec3 bumped = normalize(n + (side * slope.x + up * slope.y) * 0.7);
  float sun = max(dot(bumped, normalize(uDay - uMoon * 0.55)), 0.0);
  vec3 colour = mix(vec3(0.62, 0.6, 0.56), vec3(0.27, 0.27, 0.28), seas) * (0.75 + 0.5 * rough) + pale;
  return vec4(colour * (sun * 1.5 + 0.012), body);
}
vec3 ground(vec3 n, vec3 d, float far) {
  // Flat around the point right below, and it turns slowly.
  vec2 p = n.xz * (acos(clamp(n.y, -1.0, 1.0)) / max(length(n.xz), 1e-5)) + vec2(uTime * 0.0006, 0.37) + uOver;
  float broad = texture2D(uNoise, p * 0.42 + 0.13).a * 0.66 + texture2D(uNoise, p * 1.9).r * 0.26 + texture2D(uNoise, p * 9.0).r * 0.08;
  float land = smoothstep(0.515, 0.53, broad);
  float dry = texture2D(uNoise, p * 1.3 + 0.5).r;
  float ridge = texture2D(uNoise, p * 6.0).g;
  vec3 soil = mix(vec3(0.045, 0.1, 0.035), vec3(0.34, 0.24, 0.13), smoothstep(0.4, 0.68, dry));
  soil = mix(soil * (0.6 + 0.7 * ridge), vec3(0.75, 0.78, 0.82), smoothstep(0.72, 0.9, ridge) * smoothstep(0.56, 0.66, broad));
  vec3 sea = mix(vec3(0.006, 0.035, 0.1), vec3(0.02, 0.14, 0.2), smoothstep(0.46, 0.52, broad));
  vec3 colour = mix(sea, soil, land);

  float clouds = cloudAt(p);
  // The shadows of the clouds fall away from the sun.
  float shade = cloudAt(p + uDay.xz * 0.006);
  float sun = dot(n, uDay);
  float day = smoothstep(-0.06, 0.34, sun);
  vec3 light = mix(vec3(1.0, 0.5, 0.25), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.4, sun)) * day * 1.7;
  float glint = pow(max(dot(reflect(d, n), uDay), 0.0), 60.0) * (1.0 - land) * (1.0 - clouds);
  vec3 lit = colour * light * (1.0 - 0.55 * shade * (1.0 - clouds)) + uSunColour * glint * 0.9 * day;
  // Towns on the side where it is night.
  float towns = land * smoothstep(0.62, 0.8, texture2D(uNoise, p * 19.0).b) * smoothstep(0.5, 0.7, texture2D(uNoise, p * 3.1 + 0.7).r);
  lit += vec3(1.0, 0.6, 0.22) * towns * (1.0 - day) * (1.0 - clouds) * 0.9;
  lit = mix(lit, vec3(0.82) * light + vec3(0.006, 0.009, 0.018), clouds * 0.94);

  // More air, the flatter one looks through it.
  float flat_ = 1.0 - max(-dot(n, d), 0.0);
  float air = 0.1 + 0.85 * pow(flat_, 3.5);
  return mix(lit, BLUE * (0.02 + 0.85 * day), air * (1.0 - 0.3 * uAir));
}
void main() {
  vec3 d = normalize(vWay);
  float eye = 1.0 + uHigh;
  float b = eye * d.y;
  float hits = b * b - uHigh * (2.0 + uHigh);
  float sun = max(dot(d, uSun), 0.0);
  float pixel = length(fwidth(d));
  float edge = fwidth(hits);

  // The sky as it is from the ground, less and less of it.
  float side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSun.xz));
  // Up from the edge of the Earth, not from straight ahead.
  float dip = d.y + sqrt(max(0.0, 1.0 - 1.0 / (eye * eye)));
  vec3 horizon = mix(mix(uHorizon, uZenith, 0.42), uHorizon, side);
  vec3 sky = mix(horizon, uZenith, 1.0 - exp(-3.2 * max(dip, 0.0))) * uAir * uAir;
  sky += uSunColour * 0.3 * pow(sun, 40.0) * (0.25 + 0.75 * uAir);

  vec3 colour = vec3(0.0);
  // A soft edge, as wide as a pixel or two.
  float earth = b < 0.0 ? smoothstep(0.0, max(edge * 1.5, 1e-7), hits) : 0.0;
  if (earth > 0.0) {
    float far = -b - sqrt(max(hits, 0.0));
    vec3 n = normalize(vec3(0.0, eye, 0.0) + d * far);
    colour = ground(n, d, far);
    // From low down everything far away is haze.
    colour = mix(colour, mix(uHaze, horizon, 0.5), uAir * smoothstep(-0.5, 0.0, d.y) * 0.9);
  }
  if (earth < 1.0) {
    float dark = (1.0 - uAir) * (1.0 - uAir);
    float band = exp(-pow(dot(d, normalize(vec3(0.5, 0.62, -0.6))) * 3.6, 2.0));
    float dust = texture2D(uNoise, d.xy * 0.6 + d.z * 0.35).r;
    vec3 night = vec3(0.0015, 0.002, 0.005) + vec3(0.03, 0.032, 0.045) * band * dust * dust;
    night += vec3(0.9, 0.95, 1.0) * stars(d, 70.0, 0.965, pixel) + vec3(1.0, 0.9, 0.78) * stars(d, 130.0, 0.975 - band * 0.03, pixel) * 0.5;
    vec4 ball = dot(d, uMoon) > 0.99 ? moon(d, pixel) : vec4(0.0);
    vec3 tail = dot(d, uComet) > 0.6 ? comet(d) : vec3(0.0);
    vec3 above = sky + mix(night + tail, vec3(0.0), ball.w) * dark + ball.rgb * ball.w * (0.25 + 0.75 * dark);
    // The thin blue edge: how close to the ground this line of sight passes.
    float near = b < 0.0 ? eye * sqrt(max(0.0, 1.0 - d.y * d.y)) - 1.0 : uHigh;
    vec3 n = normalize(vec3(0.0, eye, 0.0) - d * min(b, 0.0));
    float day = smoothstep(-0.25, 0.3, dot(n, uDay));
    float thick = min(0.02, 0.002 + uHigh * 0.06);
    above += (BLUE * 0.9 * exp(-near / thick) + vec3(0.7, 0.85, 1.0) * 0.5 * exp(-near / (thick * 0.22))) * day * (1.0 - uAir);
    above += uSunColour * (smoothstep(0.99955, 0.9998, sun) * 30.0 + 0.5 * pow(sun, 900.0) * (1.0 - uAir));
    colour = mix(above, colour, earth);
  }
  // Weaker in front of the Earth, where it is day.
  if (uCurtain.x > 0.0) colour += curtains(d) * mix(0.75, 0.27, earth);
  gl_FragColor = vec4(colour, uShow);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function earth(): Mesh<SphereGeometry, ShaderMaterial> {
  const sun = new Vector3(...look.sunDirection).normalize();
  const mesh = new Mesh(new SphereGeometry(AROUND, 48, 32), new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: BackSide, depthWrite: false, transparent: true,
    uniforms: {
      uNoise: { value: noiseTexture() }, uTime: clock, uShow: { value: 0 }, uHigh: { value: 0 }, uAir: { value: 1 },
      uSun: { value: sun }, uDay: { value: new Vector3(sun.x, 1.05, sun.z).normalize() },
      uHorizon: { value: new Color(look.sky.horizon) }, uZenith: { value: new Color(look.sky.zenith) }, uHaze: { value: new Color(look.haze.colour) },
      uSunColour: { value: new Color(look.sun.colour) },
      uFar: { value: 1 }, uOver: { value: new Vector2() }, uMoon: { value: new Vector3(...MOON.at) }, uMoonSize: { value: MOON.size }, uComet: { value: new Vector3(...COMET) }, uCurtain: { value: new Vector3() },
    },
  }));
  mesh.frustumCulled = false;
  // After the clouds, and before the flame and smoke of what flies here.
  mesh.renderOrder = 15;
  mesh.layers.set(UNMIRRORED);
  mesh.visible = false;
  return mesh;
}

const [EVENING, WHITE] = [new Color(look.sun.colour), new Color('#fff3e4')];
/** How much light still comes from around it in space, where only the Earth shines. */
const EARTHSHINE = 0.4;
function light(scene: Scene, sun: DirectionalLight | undefined, air: number): void {
  scene.environmentIntensity = look.skyLight * (EARTHSHINE + (1 - EARTHSHINE) * air);
  sun?.color.copy(WHITE).lerp(EVENING, air);
}

/** Takes over from the fjord high above the clouds. `space` is how high space begins. */
export function Space({ space }: { space: number }) {
  const made = useMemo(() => earth(), []);
  const sun = useRef<DirectionalLight>(undefined);
  useEffect(() => () => {
    made.geometry.dispose();
    made.material.dispose();
  }, [made]);
  useFrame(({ scene, camera }) => {
    const { y } = camera.position;
    const show = isGone(y);
    if (show === 0 && !made.visible) return;
    const way = wayUp(y, space);
    const { uShow, uHigh, uAir, uFar, uOver, uCurtain } = made.material.uniforms;
    made.visible = show > 0;
    uShow!.value = show;
    uHigh!.value = heightOver(way);
    uAir!.value = airAt(way);
    uFar!.value = y > FURTHER.from ? FURTHER.times : 1;
    (uCurtain!.value as Vector3).set(...curtain(y, space));
    (uOver!.value as Vector2).set(camera.position.x, camera.position.z).multiplyScalar(OVER);
    sun.current ??= scene.getObjectsByProperty('isDirectionalLight', true).find((one): one is DirectionalLight => one instanceof DirectionalLight && one.castShadow);
    light(scene, sun.current, airAt(way));
  });
  return <primitive object={made} />;
}
