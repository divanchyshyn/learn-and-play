import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { DoubleSide, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Group } from 'three';
import { useReducedMotion } from '../../ui/useReducedMotion';
import { QUAY } from '../harbour/places';
import { Model } from '../Model';
import { skin, turned } from '../shapes';
import { finish, Solid } from '../solid';
import { Surface } from '../surface';
import { HAIR, leg, torso } from '../life/people';
import { forklift } from './things';

/** Seconds since it came into the picture. It stands still for those who prefer less movement. */
function useTime(move: (time: number) => void, still: number): void {
  const calm = useReducedMotion();
  const time = useRef(still);
  useFrame((_, delta) => {
    if (!calm) time.current += Math.min(delta, 0.1);
    move(time.current);
  });
}

/** Where it goes back and forth between the shed and the containers. */
const LANE = { from: 22, to: 40, z: 4.4, seconds: 9, rest: 4 } as const;
export function Forklift() {
  const group = useRef<Group>(null);
  useTime((time) => {
    const { from, to, z, seconds, rest } = LANE;
    const [round, half] = [time % ((seconds + rest) * 2), seconds + rest];
    const back = round > half;
    const t = Math.min(1, (back ? round - half : round) / seconds);
    const f = t * t * (3 - 2 * t);
    group.current!.position.set(back ? to + (from - to) * f : from + (to - from) * f, QUAY, z);
  }, 5);
  return <group ref={group} rotation={[0, Math.PI / 2, 0]}><Model make={forklift} castShadow={false} /></group>;
}

const bird = (): BufferGeometry => {
  const [white, grey] = [finish.painted('#e9e8e2', 0), finish.painted('#8d979c', 0)];
  const solid = new Solid().add(turned([[-0.26, 0.01], [-0.12, 0.06], [0.06, 0.075], [0.18, 0.05], [0.26, 0.012]], 7).rotateX(Math.PI / 2), white);
  // The wings are bent at the wrist. Pressed flat and past it, they beat.
  for (const side of [1, -1]) solid.add(skin((u, v, out) => out.set(side * (0.04 + u * 0.66), 0.03 + Math.sin(u * 1.9) * 0.2, 0.1 - Math.abs(u - 0.4) * 0.22 - v * 0.2 * (1 - u * 0.62)), 5, 1), grey);
  return solid.build();
};
const COUNT = 7;
/** Gulls that circle over a place. */
export function Gulls({ x, y, z, wide }: { x: number; y: number; z: number; wide: number }) {
  const made = useMemo(() => {
    const [shape, feathers] = [bird(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide })];
    const mesh = new InstancedMesh(shape, feathers, COUNT);
    mesh.frustumCulled = false;
    const [matrix, turn, euler, at, size] = [new Matrix4(), new Quaternion(), new Euler(0, 0, 0, 'YXZ'), new Vector3(), new Vector3()];
    const move = (time: number): void => {
      for (let i = 0; i < COUNT; i += 1) {
        const way = i % 3 ? 1 : -1;
        const angle = way * time * (0.24 + i * 0.013) + i * 2.4;
        const far = wide * (0.45 + 0.13 * ((i * 5) % COUNT) * 0.6 + 0.12 * Math.sin(time * 0.17 + i));
        at.set(x + Math.cos(angle) * far, y + Math.sin(time * 0.31 + i * 1.7) * 2.4 + (i % 4), z + Math.sin(angle) * far);
        turn.setFromEuler(euler.set(0, -angle + (way === 1 ? 0 : Math.PI), way * 0.3));
        // They glide, and beat their wings now and then.
        const beats = Math.max(0, Math.sin(time * 0.7 + i * 2.1));
        const flap = 1 - beats * (0.75 + 0.95 * Math.sin(time * 9 + i));
        mesh.setMatrixAt(i, matrix.compose(at, turn, size.set(1.1, 1.1 * flap, 1.1)));
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    return { mesh, move, dispose: () => { mesh.dispose(); shape.dispose(); feathers.dispose(); } };
  }, [x, y, z, wide]);
  useEffect(() => () => made.dispose(), [made]);
  useTime(made.move, 3);
  return <primitive object={made.mesh} />;
}

/** People who walk back and forth: from, to, and how fast. */
const WALKS = [
  { from: [24, 86.6], to: [80, 86.2], speed: 1.25 }, { from: [66, 87.4], to: [16, 87.2], speed: 1.1 }, { from: [66, 88], to: [16, 87.9], speed: 1.1 },
  { from: [42, 46.4], to: [21, 55.8], speed: 1 }, { from: [63, 56.4], to: [46.5, 56.2], speed: 1.15 }, { from: [40, 94], to: [40.4, 115], speed: 1.2 },
] as const;
export function Walkers() {
  const [bodies, legs] = [useRef<InstancedMesh>(null), useRef<InstancedMesh>(null)];
  const shapes = useMemo(() => ({ torso: torso('#31566b', HAIR), leg: leg() }), []);
  useEffect(() => () => {
    shapes.torso.dispose();
    shapes.leg.dispose();
  }, [shapes]);
  const own = useMemo(() => ({ body: new Matrix4(), limb: new Matrix4(), swing: new Matrix4() }), []);
  useTime((time) => {
    if (!bodies.current || !legs.current) return;
    WALKS.forEach(({ from, to, speed }, i) => {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const gone = (time * speed + i * 17) % (long * 2);
      const back = gone > long;
      const t = (back ? 2 * long - gone : gone) / long;
      const [x, z] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      const way = Math.atan2((to[0] - from[0]) * (back ? -1 : 1), (to[1] - from[1]) * (back ? -1 : 1));
      const step = gone * 4.4;
      // The pontoon lies lower than the quay.
      own.body.makeRotationY(way).setPosition(x, (z > 92 ? 0.68 : QUAY + 0.05) + Math.abs(Math.sin(step)) * 0.025, z);
      bodies.current!.setMatrixAt(i, own.body);
      for (const side of [0, 1]) {
        own.swing.makeRotationX(Math.sin(step + side * Math.PI) * 0.48).setPosition(side ? 0.1 : -0.1, 0.84, 0);
        legs.current!.setMatrixAt(i * 2 + side, own.limb.multiplyMatrices(own.body, own.swing));
      }
    });
    bodies.current.instanceMatrix.needsUpdate = legs.current.instanceMatrix.needsUpdate = true;
  }, 6);
  return (
    <>
      <instancedMesh ref={bodies} args={[shapes.torso, undefined, WALKS.length]} frustumCulled={false}><Surface /></instancedMesh>
      <instancedMesh ref={legs} args={[shapes.leg, undefined, WALKS.length * 2]} frustumCulled={false}><Surface /></instancedMesh>
    </>
  );
}
