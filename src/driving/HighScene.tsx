import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { BufferGeometry, Vector3 } from 'three';
import { BackSide, Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2 } from 'three';
import { finish, Glow, look, Model, Solid } from '../three';
import type { Point } from '../three';
import { UNMIRRORED } from '../three/layers';
import { bar, box, cable, rod, turned } from '../three/shapes';
import { clock, tick } from '../three/sea';
import { noiseTexture } from '../three/textures';
import { useReducedMotion } from '../ui';
import { isGone } from './space';
import { CLOUDS_AT, SUMMIT } from './world';

/** What there is high up: a landing pad on a mountain, and the clouds seen from above. */

const steel = finish.painted('#5b6468', 0.6);
const white = finish.painted('#e2e1d8', 0.4);
const EDGE = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
/** Its legs go down into the rock, further on the side where the mountain is steep. */
const LEGS = 17;

/** y = 0 is the deck. */
function pad(): BufferGeometry {
  const { radius } = SUMMIT;
  const solid = new Solid()
    .add(turned([[-0.55, 0], [-0.55, radius - 0.3], [-0.3, radius], [-0.012, radius], [0, radius - 0.1], [0, 0]], 48), finish.painted('#4a5054', 0.7));
  const ring = (from: number, to: number) => turned([[0, to], [0.012, to], [0.012, from], [0, from]], 48);
  solid.add(ring(5.9, 6.3), white).add(ring(1.5, 1.72), white).add(ring(radius - 0.32, radius - 0.12), finish.painted('#c98a10', 0.5));
  for (let i = 0; i < 4; i += 1) solid.add(bar(2.6, 0.014, 0.24).translate(3.8, 0.007, 0).rotateY((i * Math.PI) / 2), white);
  EDGE.forEach((angle, i) => {
    const at = (far: number, y: number): Point => [Math.cos(angle) * far, y, -Math.sin(angle) * far];
    solid.add(rod(at(radius - 0.1, -0.4), at(radius + 1.3, 0.1), 0.05, 6), steel).add(rod(at(radius - 0.2, 0), at(radius - 0.2, 0.22), 0.12, 8), finish.painted('#c98a10', 0.3));
    const next = EDGE[(i + 1) % EDGE.length]!;
    solid.add(rod(at(radius + 1.3, 0.1), [Math.cos(next) * (radius + 1.3), 0.1, -Math.sin(next) * (radius + 1.3)], 0.045, 6), steel);
    if (i % 2 === 0) {
      solid.add(rod(at(6.6, -0.5), at(7.4, -LEGS), 0.26, 10), steel);
      const over = EDGE[(i + 2) % EDGE.length]!;
      solid.add(rod(at(6.7, -2.4), [Math.cos(over) * 6.9, -7, -Math.sin(over) * 6.9], 0.1, 6), steel);
    }
  });
  // A hut for the weather instruments, with a mast that stays in the wind, on its own small deck.
  const [x, z] = [-11.6, 3.4];
  solid.add(box(5, 0.35, 4, 0.05).translate(x, -0.4, z), steel).add(box(3.4, 2.3, 2.8, 0.06).translate(x, 0.95, z), finish.painted('#8c2f1d', 0.6))
    .add(box(3.9, 0.16, 3.3, 0.04).translate(x, 2.2, z), steel).add(bar(0.05, 0.8, 1.1).translate(x + 1.72, 1.2, z), finish.painted('#20282c', 0));
  for (const [dx, dz] of [[-2, -1.6], [2, -1.6], [-2, 1.6], [2, 1.6]] as const) solid.add(rod([x + dx, -0.5, z + dz], [x + dx, -LEGS, z + dz], 0.18, 8), steel);
  solid.add(rod([x - 1.2, 2.2, z - 1], [x - 1.2, 7.4, z - 1], 0.06, 8), steel)
    .add(turned([[0, 0.34], [1.9, 0.2]], 12).rotateZ(-Math.PI / 2 - 0.12).translate(x - 1.2, 7.2, z - 1), { ...finish.painted('#c8501c', 0.3), roughness: 0.9 })
    .add(cable([[x - 1.2, 7.3, z - 1], [x + 0.6, 4.6, z + 0.4], [x + 1.7, 2.3, z + 1.3]], 0.015), steel);
  return solid.build();
}

const LAMPS = EDGE.filter((_, i) => i % 2 === 0).map((angle) => ({ at: [Math.cos(angle) * (SUMMIT.radius - 0.2), 0.3, -Math.sin(angle) * (SUMMIT.radius - 0.2)] as Point, colour: '#ffc27a' }));

export function Summit() {
  return (
    <group position={[SUMMIT.x, SUMMIT.top, SUMMIT.z]}>
      <Model make={pad} />
      <Glow lamps={LAMPS} size={2.2} />
    </group>
  );
}

const LAYERS = 5;
/** Metres between the layers, which together look like clouds with a thickness. */
const APART = 5;
const VERTEX = /* glsl */ `
varying vec3 vAt;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
uniform float uLayer;
uniform float uShow;
uniform vec3 uLight;
uniform vec3 uDark;
uniform vec3 uFar;
uniform vec2 uSun;
varying vec3 vAt;
float thick(vec2 p) {
  p += uTime * vec2(1.6, 0.5);
  return texture2D(uNoise, p * 0.00115).a * 0.5 + texture2D(uNoise, p * 0.0031 + 0.3).r * 0.34 + texture2D(uNoise, p * 0.0105 + 0.7).r * 0.16;
}
void main() {
  float here = thick(vAt.xz);
  // Higher up only the thickest parts are left.
  float edge = 0.4 + uLayer * 0.17;
  float body = smoothstep(edge, edge + 0.16, here);
  // Lit from the side where the sun is, and brightest on top.
  float light = clamp(0.32 + uLayer * 0.42 + (here - thick(vAt.xz + uSun * 26.0)) * 4.5, 0.0, 1.0);
  float far = distance(vAt, cameraPosition);
  vec3 colour = mix(mix(uDark, uLight, light), uFar, 1.0 - exp(-far * 0.0017));
  // It opens up right in front of the camera.
  gl_FragColor = vec4(colour, body * uShow * smoothstep(6.0, 60.0, far) * 0.9 * (1.0 - smoothstep(1000.0, 1380.0, far)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Below the horizon the sky is dark, for what is seen from the ground. From high up there is haze there, as far as one can see. */
const HAZE_VERTEX = /* glsl */ `
varying vec3 vWay;
void main() {
  vWay = position;
  vec4 at = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = at.xyww;
}
`;
const HAZE = /* glsl */ `
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uHaze;
uniform vec2 uSun;
varying vec3 vWay;
void main() {
  vec3 d = normalize(vWay);
  // The same as the sky has right at the horizon.
  float side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), uSun);
  vec3 colour = mix(mix(uHorizon, uZenith, 0.42), uHorizon, side);
  gl_FragColor = vec4(mix(colour, uHaze, smoothstep(0.0, -0.35, d.y)), 1.0 - smoothstep(0.0, 0.004, d.y));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
function haze(): Mesh<SphereGeometry, ShaderMaterial> {
  const [x, , z] = look.sunDirection;
  const mesh = new Mesh(new SphereGeometry(10, 32, 10, 0, Math.PI * 2, Math.PI * 0.49, Math.PI * 0.51), new ShaderMaterial({
    vertexShader: HAZE_VERTEX, fragmentShader: HAZE, side: BackSide, depthWrite: false, transparent: true,
    uniforms: { uHorizon: { value: new Color(look.sky.horizon) }, uZenith: { value: new Color(look.sky.zenith) }, uHaze: { value: new Color(look.haze.colour) }, uSun: { value: new Vector2(x, z).normalize() } },
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.layers.set(UNMIRRORED);
  return mesh;
}

function layers(): { all: Group; show: { value: number }; dispose: () => void } {
  const all = new Group();
  const show = { value: 0 };
  const shape = new PlaneGeometry(2800, 2800).rotateX(-Math.PI / 2);
  const [x, , z] = look.sunDirection;
  const materials = Array.from({ length: LAYERS }, (_, i) => new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: {
      uNoise: { value: noiseTexture() }, uTime: clock, uShow: show, uLayer: { value: i / (LAYERS - 1) },
      uLight: { value: new Color(look.sky.cloudLight).multiplyScalar(1.15) }, uDark: { value: new Color(look.sky.cloudDark) }, uFar: { value: new Color(look.sky.horizon).lerp(new Color(look.haze.colour), 0.5) },
      uSun: { value: new Vector2(x, z).normalize() },
    },
  }));
  materials.forEach((material, i) => {
    const layer = new Mesh(shape, material);
    layer.position.y = CLOUDS_AT + i * APART;
    // Not in the mirror of the sea, and drawn from below.
    layer.layers.set(UNMIRRORED);
    layer.renderOrder = 5 + i;
    all.add(layer);
  });
  return { all, show, dispose: () => { shape.dispose(); materials.forEach((material) => material.dispose()); } };
}
/** They come into sight on the way up. From the sea there is only the sky. */
const SEEN = [70, 150] as const;
function follow({ all, show }: ReturnType<typeof layers>, { x, y, z }: Vector3): void {
  const much = Math.min(1, Math.max(0, (y - SEEN[0]) / (SEEN[1] - SEEN[0])));
  show.value = much * much * (3 - 2 * much);
  // From far above, the painted Earth is in front of them.
  all.visible = much > 0 && isGone(y) < 1;
  all.position.set(x, 0, z);
  // What is nearest is drawn last.
  const above = y > CLOUDS_AT + (LAYERS * APART) / 2;
  all.children.forEach((layer, i) => { layer.renderOrder = 5 + (above ? i : LAYERS - i); });
}

/** A sea of clouds that the mountains stand up through. */
export function CloudSea() {
  const calm = useReducedMotion();
  const made = useMemo(() => layers(), []);
  const below = useMemo(() => haze(), []);
  useEffect(() => () => {
    below.geometry.dispose();
    below.material.dispose();
  }, [below]);
  useEffect(() => () => made.dispose(), [made]);
  useFrame(({ camera }, delta) => {
    if (!calm) tick(delta);
    follow(made, camera.position);
  });
  return <><primitive object={below} /><primitive object={made.all} /></>;
}
