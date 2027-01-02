import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2 } from 'three';
import { createRng } from '../maths';
import { useReducedMotion } from '../ui/useReducedMotion';
import { air } from './air';
import { UNMIRRORED } from './layers';

/** So many drops or flakes, in a box in front of the camera that goes with it. What leaves it at one side comes in at the other. */
const DROPS = 1500;

const VERTEX = /* glsl */ `
attribute vec4 seed;
uniform float uTime;
uniform float uRain;
uniform float uSnow;
uniform vec2 uSize;
varying vec2 vAt;
varying float vThick;
const vec3 BOX = vec3(50.0, 30.0, 50.0);
void main() {
  float flake = step(uRain, uSnow);
  // Rain is driven by the wind, and snow sinks and sways.
  vec3 wind = mix(vec3(7.0, -24.0, 2.5), vec3(0.9, -1.5, 0.5), flake) * (0.8 + 0.4 * seed.w);
  vec3 middle = cameraPosition - vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) * 24.0;
  vec3 at = seed.xyz * BOX + wind * uTime;
  at += flake * 0.5 * vec3(sin(uTime * 0.9 + seed.w * 40.0), 0.0, cos(uTime * 0.7 + seed.w * 60.0));
  at = mod(at - middle, BOX) - 0.5 * BOX + middle;
  vec4 seen = viewMatrix * vec4(at, 1.0);
  float far = max(-seen.z, 0.1);
  // Metres in one point of the picture at this distance. Nothing is thinner than that, only fainter.
  float point = 2.0 * far / (projectionMatrix[1][1] * uSize.y);
  vec2 along = normalize((viewMatrix * vec4(wind, 0.0)).xy);
  float wide = mix(0.011, 0.05 + 0.03 * seed.w, flake);
  float drawn = max(wide, point * mix(1.1, 2.4, flake));
  float tall = mix(0.75, drawn, flake);
  seen.xy += along * position.y * tall + vec2(-along.y, along.x) * position.x * drawn;
  vAt = position.xy;
  vThick = smoothstep(1.5, 5.0, far) * mix(mix(0.5, 1.0, wide / drawn) * 0.34, 0.85, flake);
  // With less of it, some are not drawn at all.
  gl_Position = seed.w < max(uRain, uSnow) ? projectionMatrix * seen : vec4(0.0, 0.0, 2.0, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
uniform vec3 uHaze;
uniform float uRain;
uniform float uSnow;
varying vec2 vAt;
varying float vThick;
void main() {
  float flake = step(uRain, uSnow);
  float line = (1.0 - vAt.x * vAt.x) * (1.0 - vAt.y * vAt.y);
  float round_ = 1.0 - smoothstep(0.5, 1.0, length(vAt));
  gl_FragColor = vec4(mix(uHaze * 1.9 + 0.05, vec3(0.85, 0.88, 0.92), flake), vThick * mix(line, round_, flake));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Rain or snow, as the air says. One draw call, and no mirror image. */
export function Falling() {
  const calm = useReducedMotion();
  const mesh = useMemo(() => {
    const { next } = createRng('falling');
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: DROPS * 4 }, next), 4));
    geometry.instanceCount = DROPS;
    const { uHaze, uRain, uSnow } = air.uniforms;
    const material = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: 2,
      uniforms: { uHaze, uRain, uSnow, uTime: { value: 10 }, uSize: { value: new Vector2(1, 1) } },
    });
    const made = new Mesh(geometry, material);
    made.frustumCulled = false;
    made.layers.set(UNMIRRORED);
    // After the sea and the sky.
    made.renderOrder = 20;
    made.onBeforeRender = (gl) => { gl.getDrawingBufferSize(material.uniforms.uSize!.value as Vector2); };
    return made;
  }, []);
  useEffect(() => () => {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }, [mesh]);
  useFrame((_, delta) => {
    mesh.visible = air.now.rain + air.now.snow > 0;
    if (!calm) mesh.material.uniforms.uTime!.value += Math.min(delta, 0.1);
  });
  return <primitive object={mesh} />;
}
