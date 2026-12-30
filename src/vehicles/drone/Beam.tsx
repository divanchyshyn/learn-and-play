import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, MathUtils } from 'three';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import type { Trip } from '../../driving/trip';
import { lightCone } from '../../three/lightCone';
import { glowTexture } from '../../three/textures';
import { SEARCH_LAMPS } from './parts';

/** From higher up than this, its light does not reach the ground. */
const REACHES = 22;
/** How far ahead of the drone the light falls, for each metre down. */
const LEANS = 0.45;

/** The searchlight: a faint cone, and the light where it falls. On when it flies low. */
export function Beam({ trip }: { trip: () => Trip }) {
  const { shape, light, shine } = useMemo(() => lightCone(), []);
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
    shine(0.34 * much);
    both.current!.children.forEach((beam) => {
      if (beam === pool.current) return;
      beam.scale.set(down * 0.24, down * 1.1, down * 0.24);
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
          <mesh geometry={shape} material={light} renderOrder={2} />
        </group>
      ))}
      <mesh ref={pool} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTexture()} color="#ffe6bd" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
    </group>
  );
}
