import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { Concrete, FitCamera, Paint, paint, Rubber, Sign, Stage, Steel } from '../three';

function Propeller() {
  const blades = useRef<Group>(null);
  useFrame((_, delta) => {
    if (blades.current) blades.current.rotation.z += delta * 0.8;
  });
  return (
    <group ref={blades} position={[2.6, 1.3, 0]}>
      <mesh rotation-x={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.6, 32]} />
        <Steel colour="#b08a4a" worn={0.2} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation-z={(i * Math.PI) / 2}>
          <mesh position={[0, 0.65, 0]} rotation-y={0.6} scale={[0.32, 0.55, 0.05]} castShadow>
            <sphereGeometry args={[1, 32, 16]} />
            <Steel colour="#b08a4a" worn={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** One of each material, to judge light and shadow. */
export default function TestScene() {
  return (
    <Stage label="Testscene">
      <FitCamera size={[7.5, 3, 2.5]} center={[0, 1.2, 0]} around={20} above={14} orbit />
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <boxGeometry args={[14, 0.5, 8]} />
        <Concrete />
      </mesh>
      <mesh position={[-2.6, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 1.5, 1.5]} />
        <Paint colour={paint.hullRed} />
      </mesh>
      <mesh position={[-0.7, 0.8, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.8, 64, 32]} />
        <Steel />
      </mesh>
      <mesh position={[1, 0.35, 0]} rotation-x={Math.PI / 2} castShadow receiveShadow>
        <torusGeometry args={[0.55, 0.3, 32, 64]} />
        <Rubber />
      </mesh>
      <Propeller />
      <Sign text="28 m" position={[-2.6, 1.95, 0.4]} />
    </Stage>
  );
}
