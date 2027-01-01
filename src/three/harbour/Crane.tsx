import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { MathUtils, Vector3 } from 'three';
import type { Group } from 'three';
import { useReducedMotion } from '../../ui/useReducedMotion';
import { UNMIRRORED } from '../layers';
import { Model } from '../Model';
import type { Point } from '../shapes';
import { craneHouseNear, cranePortalNear } from './craneNear';
import { CRANE, craneHouse, craneJib, cranePortal, hook as hookModel, wires } from './models';

const stays = () => wires('x', 0.5, 0.035);
const hoist = () => wires('y', 0.32, 0.022);
const REACH = { least: 6, most: CRANE.hinge[0] + CRANE.jib * 0.985 };

/** Where the crane has to point for its hook to hang over a place this far away, seen from above. */
export function aimCrane(x: number, z: number): { turn: number; lift: number; tip: number } {
  const reach = MathUtils.clamp(Math.hypot(x, z), REACH.least, REACH.most);
  const lift = Math.acos((reach - CRANE.hinge[0]) / CRANE.jib);
  return { turn: Math.atan2(-z, x), lift, tip: CRANE.hinge[1] + Math.sin(lift) * CRANE.jib };
}

interface Props {
  /** Where it stands, on its portal. */
  at: Point;
  /** Where the eye of the hook is, in the scene. When this changes the crane turns, lifts and lowers to get there. It reaches 6 to 20 m. */
  hook: Point;
  /** Metres per second. */
  speed?: number;
  onArrive?: () => void;
  /** With more detail, where the player comes close to it. */
  near?: boolean;
  /** What hangs in the hook, measured from its eye. */
  children?: ReactNode;
}

/** The harbour crane. It cuts to the place at once if the player prefers less movement. */
export function Crane({ at, hook, speed = 5, onArrive, near = false, children }: Props) {
  const invalidate = useThree((state) => state.invalidate);
  const cut = useReducedMotion();
  const house = useRef<Group>(null);
  const jib = useRef<Group>(null);
  const stay = useRef<Group>(null);
  const wire = useRef<Group>(null);
  const eye = useRef<Group>(null);
  const way = useRef({ from: new Vector3(...hook), to: new Vector3(...hook), now: new Vector3(...hook), time: 1, length: 1, told: true });
  const arrived = useRef(onArrive);
  useEffect(() => {
    arrived.current = onArrive;
  }, [onArrive]);

  const [x, y, z] = hook;
  useEffect(() => {
    const move = way.current;
    move.from.copy(move.now);
    move.to.set(x, y, z);
    move.length = MathUtils.clamp(move.from.distanceTo(move.to) / speed, 0.35, 3.5);
    move.time = 0;
    move.told = false;
    invalidate();
  }, [x, y, z, speed, invalidate]);

  useFrame((_, delta) => {
    const move = way.current;
    move.time = cut ? move.length : Math.min(move.length, move.time + Math.min(delta, 0.1));
    move.now.lerpVectors(move.from, move.to, MathUtils.smootherstep(move.time / move.length, 0, 1));
    const { turn, lift, tip } = aimCrane(move.now.x - at[0], move.now.z - at[2]);
    house.current!.rotation.y = turn;
    jib.current!.rotation.z = lift;
    const [dx, dy] = [CRANE.hinge[0] + Math.cos(lift) * CRANE.jib - 0.8 - CRANE.top[0], tip - CRANE.top[1]];
    stay.current!.rotation.z = Math.atan2(dy, dx);
    stay.current!.scale.x = Math.hypot(dx, dy);
    eye.current!.position.copy(move.now);
    wire.current!.scale.y = Math.max(0.1, at[1] + tip - move.now.y - 1.1);
    if (move.time < move.length) invalidate();
    else if (!move.told) {
      move.told = true;
      arrived.current?.();
    }
  });

  return (
    <>
      <group position={[...at]}>
        <Model make={cranePortal} />
        {near && <Model make={cranePortalNear} layers={UNMIRRORED} castShadow={false} />}
        <group ref={house}>
          <Model make={craneHouse} />
          {near && <Model make={craneHouseNear} layers={UNMIRRORED} castShadow={false} />}
          <group ref={jib} position={[...CRANE.hinge, 0]}><Model make={craneJib} /></group>
          <group ref={stay} position={[...CRANE.top, 0]}><Model make={stays} castShadow={false} /></group>
        </group>
      </group>
      <group ref={eye}>
        <Model make={hookModel} />
        <group ref={wire} position={[0, 1.1, 0]}><Model make={hoist} castShadow={false} /></group>
        {children}
      </group>
    </>
  );
}
