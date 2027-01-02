import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Color, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { air } from '../air';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../maths';
import { useReducedMotion } from '../../ui/useReducedMotion';
import { DETAIL } from '../layers';
import { bar } from '../shapes';
import { groomed, onLift, runPoint } from './slope';

/** How much of their light the masts give, when they have power. */
const LIT = 0.34;
const CHAIRS = 22;
const SKIERS = 16;
/** Seconds for a chair to go all the way round. */
const ROUND = 150;
const JACKETS = ['#c23a24', '#2a6fa3', '#d9a21f', '#3d7a4e', '#d8d6cf', '#7a3f78'];

/** The ski resort: lit runs, a lift that goes round, and people on their way down. Three draw calls. */
export function Resort() {
  const calm = useReducedMotion();
  const made = useMemo(() => {
    const snow = mergeGeometries(groomed());
    // As if lit by the masts along it.
    const lit = new MeshStandardMaterial({ color: '#e9eef2', roughness: 0.85, emissive: '#ffe3b8', emissiveIntensity: LIT });
    const chair = mergeGeometries([bar(0.1, 2.6, 0.1).translate(0, -1.3, 0), bar(2.2, 0.12, 0.7).translate(0, -2.6, 0), bar(2.2, 0.8, 0.1).translate(0, -2.2, -0.35)]);
    // A body that leans forwards, a head, and skis.
    const skier = mergeGeometries([bar(0.55, 1.05, 0.4).rotateX(0.25).translate(0, 0.85, 0), bar(0.3, 0.32, 0.3).translate(0, 1.6, 0.18), bar(0.6, 0.06, 1.9).translate(0, 0.03, 0.1)]);
    const [metal, cloth] = [new MeshStandardMaterial({ color: '#2e3639', roughness: 0.6 }), new MeshStandardMaterial({ roughness: 0.9 })];
    const [chairs, skiers] = [new InstancedMesh(chair, metal, CHAIRS), new InstancedMesh(skier, cloth, SKIERS)];
    for (const mesh of [chairs, skiers]) {
      mesh.frustumCulled = false;
      mesh.layers.set(DETAIL);
    }
    const rng = createRng('skiers');
    const people = Array.from({ length: SKIERS }, (_, i) => ({ run: i % 2, from: rng.next(), seconds: 32 + rng.next() * 26, wide: 2.5 + rng.next() * 3, bends: 6 + rng.next() * 5 }));
    people.forEach((_, i) => skiers.setColorAt(i, new Color(JACKETS[i % JACKETS.length])));
    const turn = new Matrix4();
    const [here, next, lean] = [new Vector3(), new Vector3(), new Euler(0, 0, 0, 'YXZ')];
    const move = (time: number): void => {
      const [a, b] = [onLift(0), onLift(1)];
      const way = Math.atan2(b[0] - a[0], b[2] - a[2]);
      for (let i = 0; i < CHAIRS; i += 1) {
        const round = (i / CHAIRS + time / ROUND) % 1;
        const [t, side] = round < 0.5 ? [round * 2, -2.2] : [2 - round * 2, 2.2];
        const [x, y, z] = onLift(t, side);
        chairs.setMatrixAt(i, turn.makeRotationY(round < 0.5 ? way : way + Math.PI).setPosition(x, y, z));
      }
      people.forEach(({ run, from, seconds, wide, bends }, i) => {
        const t = (from + time / seconds) % 1;
        const at = (s: number) => runPoint(run, s, Math.sin(s * bends * Math.PI * 2) * wide);
        here.set(...at(t));
        next.set(...at(Math.min(1, t + 0.004)));
        // They look where they are going, and lean with the slope.
        const [dx, dy, dz] = [next.x - here.x, next.y - here.y, next.z - here.z];
        turn.makeRotationFromEuler(lean.set(-Math.atan2(dy, Math.hypot(dx, dz)) * 0.7, Math.atan2(dx, dz), 0)).setPosition(here);
        skiers.setMatrixAt(i, turn);
      });
      chairs.instanceMatrix.needsUpdate = skiers.instanceMatrix.needsUpdate = true;
    };
    move(0);
    return { snow, lit, chairs, skiers, move, dispose: () => { for (const one of [snow, lit, chair, skier, metal, cloth, chairs, skiers]) one.dispose(); } };
  }, []);
  useEffect(() => () => made.dispose(), [made]);
  const time = useRef(0);
  useFrame((_, delta) => {
    made.lit.emissiveIntensity = LIT * air.now.lamps;
    if (calm) return;
    time.current += Math.min(delta, 0.1);
    made.move(time.current);
  });
  return (
    <>
      <mesh geometry={made.snow} material={made.lit} />
      <primitive object={made.chairs} />
      <primitive object={made.skiers} />
    </>
  );
}
