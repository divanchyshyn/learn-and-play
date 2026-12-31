import { useFrame } from '@react-three/fiber';
import { use, useEffect, useMemo, useRef } from 'react';
import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector2 } from 'three';
import { useReducedMotion } from '../../ui/useReducedMotion';
import { look } from '../look';
import { Quality } from '../quality';
import { chimney } from './houses';
import { sites } from './sites';

/** Puffs above each chimney that smokes, and seconds until one is gone. */
const PUFFS = 9;
const LASTS = 16;

const VERTEX = /* glsl */ `
attribute float born;
uniform float uTime;
uniform vec2 uSize;
varying float vThick;
varying float vFar;
void main() {
  float age = fract(born + uTime / ${LASTS.toFixed(1)});
  // Straight up at first, and then with the wind.
  vec3 at = position + vec3(age * age * 13.0 + sin(born * 40.0 + age * 5.0) * age, age * 15.0 - age * age * 5.0, age * age * 5.0);
  vec4 seen = modelViewMatrix * vec4(at, 1.0);
  vFar = -seen.z;
  vThick = smoothstep(0.0, 0.08, age) * (1.0 - age) * (1.0 - age);
  gl_Position = projectionMatrix * seen;
  gl_PointSize = (1.2 + age * 8.0) * projectionMatrix[1][1] * uSize.y * 0.5 / vFar;
}
`;
const FRAGMENT = /* glsl */ `
uniform vec3 uColour;
varying float vThick;
varying float vFar;
void main() {
  float away = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(uColour, vThick * 0.62 * smoothstep(1.0, 0.0, away) * exp(-vFar * 0.0012));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Thin smoke from the chimneys of about a third of the houses, in one draw call. */
export function Smoke() {
  const calm = useReducedMotion();
  const quality = use(Quality);
  const smoke = useMemo(() => {
    const from = sites().filter(({ kind, seed }) => kind === 'house' && (seed * 100) % 1 < 0.34).map(chimney);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(from.flatMap((at) => Array.from({ length: PUFFS }, () => at).flat())), 3));
    geometry.setAttribute('born', new BufferAttribute(new Float32Array(from.flatMap((_, house) => Array.from({ length: PUFFS }, (__, i) => (i + (house * 0.618) % 1) / PUFFS))), 1));
    const material = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uSize: { value: new Vector2(1, 1) }, uColour: { value: new Color(look.haze.colour).lerp(new Color(look.sky.cloudLight), 0.35) } },
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    // The sea does not mirror anything this thin.
    points.onBeforeRender = (gl) => { gl.getDrawingBufferSize(material.uniforms.uSize!.value as Vector2); };
    return { points, geometry, material };
  }, []);
  useEffect(() => () => {
    smoke.geometry.dispose();
    smoke.material.dispose();
  }, [smoke]);
  const time = useRef(0);
  useFrame((_, delta) => {
    if (calm) return;
    time.current += Math.min(delta, 0.1);
    smoke.material.uniforms.uTime!.value = time.current;
  });
  return quality >= 3 ? null : <primitive object={smoke.points} />;
}
