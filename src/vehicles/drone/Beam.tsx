import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, ConeGeometry, MathUtils, ShaderMaterial } from 'three';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import type { Trip } from '../../driving/trip';
import { glowTexture } from '../../three/textures';
import { SEARCH_LAMPS } from './parts';

/** From higher up than this, its light does not reach the ground. */
const REACHES = 22;
/** How far ahead of the drone the light falls, for each metre down. */
const LEANS = 0.45;

/** Light in the air: strongest at the lamp, and thinner towards the sides of the cone, so that it has no edge. */
const VERTEX = /* glsl */ `
varying float vDown;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vDown = 0.5 - position.y;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalMatrix * normal;
  vView = -at.xyz;
  gl_Position = projectionMatrix * at;
}
`;
const FRAGMENT = /* glsl */ `
uniform float uMuch;
varying float vDown;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float through = pow(abs(dot(normalize(vNormal), normalize(vView))), 2.5);
  gl_FragColor = vec4(vec3(1.0, 0.88, 0.68) * through * pow(1.0 - vDown, 1.8) * uMuch, 1.0);
}
`;

/** The searchlight: a faint cone, and the light where it falls. On when it flies low. */
export function Beam({ trip }: { trip: () => Trip }) {
  const [shape, light] = useMemo(() => [
    new ConeGeometry(1, 1, 32, 1, true),
    new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uMuch: { value: 0 } }, transparent: true, blending: AdditiveBlending, depthWrite: false }),
  ] as const, []);
  useEffect(() => () => {
    shape.dispose();
    light.dispose();
  }, [shape, light]);
  const both = useRef<Group>(null);
  const pool = useRef<Mesh>(null);
  useFrame(() => {
    const { level: { y, floor }, power } = trip();
    // The water is lower than the lowest it flies.
    const down = y - (floor < 1.3 ? 0 : floor) + SEARCH_LAMPS[0]!.at[1];
    const much = power === null || y - floor < 0.6 ? 0 : 1 - MathUtils.smoothstep(down, REACHES * 0.45, REACHES);
    both.current!.visible = much > 0.01;
    if (much <= 0.01) return;
    both.current!.children.forEach((beam) => {
      if (beam === pool.current) return;
      beam.scale.set(down * 0.24, down * 1.1, down * 0.24);
      const { uMuch } = ((beam.children[0] as Mesh).material as ShaderMaterial).uniforms;
      uMuch!.value = 0.34 * much;
    });
    const [x, height] = SEARCH_LAMPS[0]!.at;
    pool.current!.position.set(x + down * LEANS, height - down + 0.12, 0);
    pool.current!.scale.set(down * 0.75 + 1, down * 0.62 + 1.2, 1);
    (pool.current!.material as MeshBasicMaterial).opacity = 0.42 * much;
  });
  return (
    <group ref={both} visible={false}>
      {SEARCH_LAMPS.map(({ at }, i) => (
        <group key={i} position={[...at]} rotation={[0, 0, Math.atan(LEANS)]}>
          <mesh geometry={shape} material={light} position={[0, -0.5, 0]} renderOrder={2} />
        </group>
      ))}
      <mesh ref={pool} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTexture()} color="#ffe6bd" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
    </group>
  );
}
