import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial } from 'three';
import type { Group, Object3D } from 'three';
import { Model } from '../three';
import { flatSatellite, satellite, station } from './orbit';
import { alongOf, ROW, SATELLITES, sizeAt, STATION } from './passes';
import type { Pass } from './passes';
import type { Trip } from './trip';

/** What the rocket meets in space, on its way past it. */

/** The rocket floats about so high above where space begins. */
const FLOATS = 250;
/** Metres below that from where it can be seen: it comes down into the picture from above. */
const SEEN = 1400;
/** How they lie, in radians, and how they turn in a second. */
const TURNS = [[0.95, 0.5, 0.25, 0.05], [0.8, 0.3, 0.5, -0.07], [-0.9, 1.9, -0.3, 0.04]] as const;

function row(): InstancedMesh {
  const mesh = new InstancedMesh(flatSatellite(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, emissive: '#aab4c4', emissiveIntensity: 0.25 }), ROW.many);
  mesh.frustumCulled = false;
  return mesh;
}
/** `time` is null for those who prefer less movement: then it stands still half-way. */
function put(one: Object3D, pass: Pass, time: number | null): void {
  const along = time === null ? 0 : alongOf(pass, time);
  const size = along === null ? 0 : sizeAt(pass, along);
  one.visible = size > 0;
  if (!one.visible) return;
  const { near: [x, y, z], way } = pass;
  one.position.set(x + way[0] * along!, y + way[1] * along!, z + way[2] * along!);
  one.scale.setScalar(size);
}
const place = new Matrix4();
function putRow(mesh: InstancedMesh, time: number | null): void {
  const first = time === null ? (ROW.many * ROW.apart) / 2 : alongOf(ROW, time);
  mesh.visible = first !== null;
  if (first === null) return;
  const { near: [x, y, z], way } = ROW;
  for (let i = 0; i < ROW.many; i += 1) {
    const along = first - i * ROW.apart;
    const size = sizeAt(ROW, along);
    mesh.setMatrixAt(i, place.makeScale(size, size, size).setPosition(x + way[0] * along, y + way[1] * along, z + way[2] * along));
  }
  mesh.instanceMatrix.needsUpdate = true;
}

export function Orbit({ trip, space }: { trip: RefObject<Trip>; space: number }) {
  const all = useRef<Group>(null);
  const large = useRef<Group>(null);
  const small = useRef<Group>(null);
  /** When it came up here. */
  const began = useRef(0);
  /** How high they pass. It follows the rocket while that is in space, and stays there when it falls. */
  const high = useRef(0);
  const pearls = useMemo(() => row(), []);
  useEffect(() => () => {
    pearls.geometry.dispose();
    (pearls.material as MeshStandardMaterial).dispose();
    pearls.dispose();
  }, [pearls]);
  useFrame((_, delta) => {
    const { hull, level, time, calm } = trip.current;
    const group = all.current!;
    const isThere = level.y > space + FLOATS - SEEN;
    if (isThere && !group.visible) {
      began.current = time;
      high.current = Math.max(space + FLOATS, level.y);
    }
    if (level.y > space) high.current = MathUtils.damp(high.current, level.y, 0.9, Math.min(delta, 0.1));
    group.visible = isThere;
    if (!isThere) return;
    group.position.set(hull.x, high.current, hull.z);
    const since = calm ? null : time - began.current;
    put(large.current!, STATION, since);
    small.current!.children.forEach((child, i) => {
      put(child, SATELLITES[i]!, since);
      const [x, y, z, spin] = TURNS[i]!;
      child.rotation.set(x, y + (since ?? 0) * spin, z);
    });
    putRow(pearls, since);
  });
  return (
    <group ref={all} visible={false}>
      <group ref={large}><Model make={station} rotation={[0.35, 0.5, 0.16]} castShadow={false} receiveShadow={false} /></group>
      <group ref={small}>
        {SATELLITES.map(({ first }) => <group key={first}><Model make={satellite} castShadow={false} receiveShadow={false} /></group>)}
      </group>
      <primitive object={pearls} />
    </group>
  );
}
