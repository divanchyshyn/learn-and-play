import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { InstancedMesh, Matrix4, MeshStandardMaterial } from 'three';
import type { Group } from 'three';
import { Model } from '../three';
import { clock } from '../three/sea';
import { flatSatellite, satellite, station } from './orbit';
import { toward } from './space';
import type { Trip } from './trip';

/** What the rocket meets in space. It is all around where the rocket floats, and seen only from near there. */

/** The rocket floats about so high above where space begins. */
const FLOATS = 250;
/** Metres below that from where it can be seen: it comes down into the picture from above. */
const SEEN = 1400;

/** Which way, how far down and how far away, and how it turns. The berth of the rocket looks at 58 degrees. */
const STATION = { at: toward(67, -31, 300), turn: [0.35, 0.5, 0.16] } as const;
const SATELLITES = [
  { at: toward(20, -24, 85), turn: [0.95, 0.5, 0.25], spin: 0.05 },
  { at: toward(165, -14, 70), turn: [0.8, 0.3, 0.5], spin: -0.07 },
  { at: toward(265, 12, 95), turn: [-0.9, 1.9, -0.3], spin: 0.04 },
] as const;

/** A row of equal satellites, like pearls on a string. They pass slowly, one place at a time, so the row never ends. */
const ROW = { many: 26, apart: 26, speed: 3 } as const;
const PASSES = { at: toward(108, -12, 330), heading: 2.1 } as const;
function row(): InstancedMesh {
  const mesh = new InstancedMesh(flatSatellite(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, emissive: '#aab4c4', emissiveIntensity: 0.25 }), ROW.many);
  mesh.frustumCulled = false;
  return mesh;
}
const one = new Matrix4();
function pass(mesh: InstancedMesh): void {
  const on = (clock.value * ROW.speed) % ROW.apart;
  for (let i = 0; i < ROW.many; i += 1) {
    const along = (i - ROW.many / 2) * ROW.apart + on;
    // They come and go by growing and shrinking at the ends. The row bends with the Earth.
    const size = Math.min(1, (ROW.many / 2 - Math.abs(along / ROW.apart)) / 2);
    mesh.setMatrixAt(i, one.makeScale(size, size, size).setPosition(along, -(along ** 2) / 2600, 0));
  }
  mesh.instanceMatrix.needsUpdate = true;
}

export function Orbit({ trip, space }: { trip: RefObject<Trip>; space: number }) {
  const all = useRef<Group>(null);
  const turning = useRef<Group>(null);
  const pearls = useMemo(() => row(), []);
  useEffect(() => () => {
    pearls.geometry.dispose();
    (pearls.material as MeshStandardMaterial).dispose();
    pearls.dispose();
  }, [pearls]);
  useFrame(() => {
    const { hull, level } = trip.current;
    const group = all.current!;
    group.visible = level.y > space + FLOATS - SEEN;
    if (!group.visible) return;
    group.position.set(hull.x, space + FLOATS, hull.z);
    turning.current!.children.forEach((child, i) => {
      const { turn: [x, y, z], spin } = SATELLITES[i]!;
      child.rotation.set(x, y + clock.value * spin, z);
    });
    pass(pearls);
  });
  return (
    <group ref={all} visible={false}>
      <Model make={station} position={[...STATION.at]} rotation={[...STATION.turn]} castShadow={false} receiveShadow={false} />
      <group ref={turning}>
        {SATELLITES.map(({ at }) => <Model key={at[0]} make={satellite} position={[...at]} castShadow={false} receiveShadow={false} />)}
      </group>
      <group position={[...PASSES.at]} rotation={[0, PASSES.heading, 0]}><primitive object={pearls} /></group>
    </group>
  );
}
