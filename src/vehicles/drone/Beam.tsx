import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, MathUtils } from 'three';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import type { Trip } from '../../driving/trip';
import { glowTexture } from '../../three/textures';
import { SEARCH_LAMPS } from './parts';

/** From higher up than this, its light does not reach the ground. */
const REACHES = 22;
/** How far ahead of the drone the light falls, for each metre down. */
const LEANS = 0.45;

/** An open cone, one metre long and one wide at the end, that is lightest at the lamp. */
function cone(): BufferGeometry {
  const around = 20;
  const [positions, colours]: [number[], number[]] = [[], []];
  for (let i = 0; i < around; i += 1) {
    const [a, b] = [i, i + 1].map((k) => (k / around) * Math.PI * 2) as [number, number];
    positions.push(0, 0, 0, Math.cos(a), -1, Math.sin(a), Math.cos(b), -1, Math.sin(b));
    colours.push(1, 0.9, 0.72, 0, 0, 0, 0, 0, 0);
  }
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  made.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3));
  return made;
}

/** The searchlight: a faint cone, and the light where it falls. On when it flies low. */
export function Beam({ trip }: { trip: () => Trip }) {
  const shape = useMemo(() => cone(), []);
  useEffect(() => () => shape.dispose(), [shape]);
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
      const mesh = beam as Mesh;
      if (mesh === pool.current) return;
      mesh.scale.set(down * 0.2, down, down * 0.2);
      (mesh.material as MeshBasicMaterial).opacity = 0.075 * much;
    });
    const [x, height] = SEARCH_LAMPS[0]!.at;
    pool.current!.position.set(x + down * LEANS, height - down + 0.12, 0);
    pool.current!.scale.set(down * 0.75 + 1, down * 0.62 + 1.2, 1);
    (pool.current!.material as MeshBasicMaterial).opacity = 0.42 * much;
  });
  return (
    <group ref={both} visible={false}>
      {SEARCH_LAMPS.map(({ at }, i) => (
        <mesh key={i} geometry={shape} position={[...at]} rotation={[0, 0, Math.atan(LEANS)]} renderOrder={2}>
          <meshBasicMaterial vertexColors transparent opacity={0} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} fog={false} />
        </mesh>
      ))}
      <mesh ref={pool} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTexture()} color="#ffe6bd" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
    </group>
  );
}
