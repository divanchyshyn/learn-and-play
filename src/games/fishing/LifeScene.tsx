import { useFrame } from '@react-three/fiber';
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { Ref } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, MathUtils, MeshStandardMaterial, Object3D, PointsMaterial } from 'three';
import type { Group, InstancedMesh, Mesh } from 'three';
import { createRng } from '../../maths';
import { glowTexture } from '../../three/textures';
import { gullShape, herringShape, jellyfishShape, orcaShape, sealShape } from './animals';
import { FLOOR } from './models';
import { BELOW, clock, swimmer } from './sea';
import { visitsAt } from './visits';
import type { Visit, Visitor } from './visits';

/** What moves by itself: animals that pass, gulls, drops and bubbles, and what drifts in the water. */

interface Path { x: number; y: number; z: number; roll: number }
/** How far a visit has come, from the clock that everything in the sea follows. */
const now = (key: string): Visit | undefined => visitsAt(clock.value).find((visit) => visit.key === key);
const calmDelta = (delta: number): number => Math.min(delta, 0.1);

const HERRINGS = 90;
function Shoal({ visit }: { visit: string }) {
  const mesh = useRef<InstancedMesh>(null);
  const skin = useMemo(() => swimmer({ haze: 0.34 }), []);
  useEffect(() => () => skin.material.dispose(), [skin]);
  const places = useMemo(() => {
    const { next } = createRng('herring');
    const spread = () => (next() + next() + next()) / 1.5 - 1;
    return Array.from({ length: HERRINGS }, () => ({ x: spread() * 2.4, y: spread() * 0.85, z: spread() * 0.8, own: next() * 6 }));
  }, []);
  const dummy = useMemo(() => new Object3D(), []);
  useFrame((_, delta) => {
    const here = now(visit);
    if (!here) return;
    skin.beat.value += calmDelta(delta) * 13;
    const t = clock.value;
    const way = (share: number) => ({ x: here.from * (11 - 22 * share), y: -2.35 + 0.75 * Math.sin(share * 9 + 0.6), z: -4.4 + 0.7 * Math.cos(share * 7) });
    places.forEach(({ x, y, z, own }, i) => {
      // Those at the back turn a little later.
      const [at, next] = [way(here.share - x * 0.03), way(here.share - x * 0.03 + 0.004)];
      dummy.position.set(at.x, at.y + y * (1 + 0.25 * Math.sin(t * 1.4 + own)), at.z + z + 0.1 * Math.sin(t * 2 + own));
      dummy.rotation.set(0.35 * Math.sin(t * 1.1 + own * 0.4 + x), Math.atan2(at.z - next.z, next.x - at.x) + 0.12 * Math.sin(t * 3 + own), Math.atan2(next.y - at.y, Math.abs(next.x - at.x)), 'YXZ');
      dummy.scale.setScalar(0.34 + 0.03 * Math.sin(own * 5));
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh layers-mask={BELOW} ref={mesh} args={[herringShape(), skin.material, HERRINGS]} frustumCulled={false} />;
}

/** One that swims along a path, given by how far it has come. */
function Passing({ visit, shape, long, haze, beats, way }: { visit: string; shape: () => BufferGeometry; long: number; haze: number; beats: number; way: (share: number) => Path }) {
  const group = useRef<Group>(null);
  const skin = useMemo(() => swimmer({ haze, upDown: true }), [haze]);
  useEffect(() => () => skin.material.dispose(), [skin]);
  useFrame((_, delta) => {
    const here = now(visit);
    if (!here) return;
    const [at, next] = [way(here.share), way(here.share + 0.01)];
    skin.beat.value -= calmDelta(delta) * beats;
    skin.depth.value = at.y;
    group.current!.position.set(here.from * at.x, at.y, at.z);
    // It looks where it goes.
    group.current!.rotation.set(at.roll, Math.atan2(at.z - next.z, here.from * (next.x - at.x)), Math.atan2(next.y - at.y, Math.hypot(next.x - at.x, next.z - at.z)), 'YZX');
  });
  return <group ref={group} position-y={-50}><mesh layers-mask={BELOW} geometry={shape()} material={skin.material} scale={long} /></group>;
}

const ORCA = (share: number): Path => ({ x: 13 - 26 * share, y: -2.7 + 0.55 * Math.sin(share * 7), z: -6.4 + 1.1 * Math.sin(share * 3.1), roll: 0.12 * Math.sin(share * 8) });
/** It comes down from the surface, turns over once, and goes up again. */
const SEAL = (share: number): Path => ({ x: 8.5 - 17 * share, y: -0.7 - 2.5 * Math.sin(share * Math.PI) + 0.25 * Math.sin(share * 14), z: -3.7, roll: Math.PI * 2 * MathUtils.smoothstep(share, 0.38, 0.62) });

/** Jellyfish hang in the water, and every pulse lifts them a little. */
function Jellyfish({ visit }: { visit: string }) {
  const group = useRef<Group>(null);
  const { material, seen } = useMemo(() => {
    const made = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0, roughness: 0.35, side: DoubleSide, depthWrite: false, emissive: '#8a3c14', emissiveIntensity: 0.5 });
    made.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = clock;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float pulse = sin(uTime * 2.1 + position.y * 5.0 + modelMatrix[3].z);
        transformed.xz *= 1.0 + 0.16 * pulse * smoothstep(-0.7, 0.05, position.y);
        transformed.x += 0.16 * position.y * sin(uTime * 0.8 + position.y * 3.0);`);
    };
    return { material: made, seen: { least: 0 } };
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    const here = now(visit);
    if (!here) return;
    seen.least = Math.min(MathUtils.smoothstep(here.share, 0, 0.12), 1 - MathUtils.smoothstep(here.share, 0.86, 1));
    material.opacity = 0.82 * seen.least;
    group.current!.position.set(here.from * (1.4 - 3 * here.share), 1.1 * here.share + 0.07 * Math.sin(clock.value * 2.1 - 0.9), 0);
  });
  return (
    <group ref={group} position-y={-50}>
      {([[-1.2, -3.1, -2.9, 1.15], [1.7, -3.9, -3.6, 0.8], [3.3, -2.6, -4.4, 0.9]] as const).map(([x, y, z, size]) => (
        <mesh key={x} layers-mask={BELOW} geometry={jellyfishShape()} material={material} position={[x, y, z]} scale={size} rotation-z={0.12 * x} />
      ))}
    </group>
  );
}

function VisitorOf({ who, visit }: { who: Visitor; visit: string }) {
  if (who === 'shoal') return <Shoal visit={visit} />;
  if (who === 'jellyfish') return <Jellyfish visit={visit} />;
  return who === 'orca'
    ? <Passing visit={visit} shape={orcaShape} long={5.4} haze={0.42} beats={3.4} way={ORCA} />
    : <Passing visit={visit} shape={sealShape} long={2} haze={0.2} beats={6} way={SEAL} />;
}

/** Those that are here now. Each is made when it comes, and freed when it has left. */
export function Visitors() {
  const [here, setHere] = useState('');
  useFrame(() => {
    const keys = visitsAt(clock.value).map(({ key }) => key).join('|');
    if (keys !== here) setHere(keys);
  });
  return here.split('|').filter(Boolean).map((key) => <VisitorOf key={key} who={key.split(' ')[0] as Visitor} visit={key} />);
}

const GULLS = [{ r: 6, y: 3.7, z: -13, fast: 0.23, own: 0 }, { r: 8, y: 4.5, z: -18, fast: -0.17, own: 2 }, { r: 5, y: 3.1, z: -15, fast: 0.2, own: 4.4 }] as const;
/** Gulls in wide rings behind the boat, now with beating wings and now gliding. */
export function Gulls({ still }: { still: boolean }) {
  const birds = useRef<Group>(null);
  const materials = useMemo(() => GULLS.map(() => {
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
    const lift = { value: 0 };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uLift = lift;
      shader.vertexShader = `uniform float uLift;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        float far = max(0.0, abs(position.z) - 0.05);
        transformed.y += far * uLift + 0.5 * far * far * (0.35 - uLift);`);
    };
    return { material, lift };
  }), []);
  useEffect(() => () => materials.forEach(({ material }) => material.dispose()), [materials]);
  useFrame(() => {
    GULLS.forEach(({ r, y, z, fast, own }, i) => {
      const bird = birds.current!.children[i] as Mesh;
      const t = clock.value;
      const turn = t * fast + own;
      const glides = MathUtils.smoothstep(Math.sin(t * 0.5 + own * 2), -0.1, 0.35);
      materials[i]!.lift.value = MathUtils.lerp(0.75 * Math.sin(t * 9 + own), 0.16, glides);
      bird.position.set(Math.cos(turn) * r * 1.5, y + 0.35 * Math.sin(t * 0.4 + own), z + Math.sin(turn) * r * 0.5);
      bird.rotation.set(0, 0, 0);
      bird.rotation.set(-Math.sign(fast) * 0.3, Math.atan2(-Math.cos(turn) * 0.5 * Math.sign(fast), -Math.sin(turn) * 1.5 * Math.sign(fast)), 0, 'YXZ');
    });
  });
  if (still) return null;
  return <group ref={birds}>{GULLS.map(({ own }, i) => <mesh key={own} geometry={gullShape()} material={materials[i]!.material} scale={1.25} />)}</group>;
}

/** Breaks the surface at x, or lets some bubbles go. */
export interface Spray {
  splash: (x: number, z: number, strength: number) => void;
  drip: (x: number, y: number, z: number) => void;
  bubble: (x: number, y: number, z: number) => void;
}

const DROPS = 120;
const BUBBLES = 90;
const GONE = -60;
/** Drops that fall and bubbles that rise. */
export function Particles({ ref }: { ref: Ref<Spray> }) {
  const { sets, rng } = useMemo(() => {
    const pool = (count: number, colour: string, size: number) => {
      const at = new Float32Array(count * 3).fill(GONE);
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(at, 3));
      const material = new PointsMaterial({ map: glowTexture(), color: colour, size, transparent: true, depthWrite: false, blending: AdditiveBlending });
      return { at, speed: new Float32Array(count * 3), next: 0, count, geometry, material };
    };
    return { sets: { drops: pool(DROPS, '#fff1dd', 0.24), bubbles: pool(BUBBLES, '#d9fff2', 0.17) }, rng: createRng('spray') };
  }, []);
  useEffect(() => () => {
    for (const { geometry, material } of [sets.drops, sets.bubbles]) {
      geometry.dispose();
      material.dispose();
    }
  }, [sets]);
  const send = (set: typeof sets.drops, at: readonly number[], speed: readonly number[]) => {
    set.at.set(at, set.next * 3);
    set.speed.set(speed, set.next * 3);
    set.next = (set.next + 1) % set.count;
  };
  useImperativeHandle(ref, () => {
    const some = () => rng.next() - 0.5;
    return {
      splash: (x, z, strength) => {
        for (let i = 0; i < 34 * strength; i += 1) send(sets.drops, [x + some() * 0.35, 0.08, z + some() * 0.3], [some() * 2.6, (1.1 + rng.next() * 2.7) * strength ** 0.5, some() * 1.2]);
        for (let i = 0; i < 9; i += 1) send(sets.bubbles, [x + some() * 0.5, -0.35 - rng.next() * 0.7, z + some() * 0.2], [some() * 0.3, 0.5 + rng.next() * 0.7, 0]);
      },
      drip: (x, y, z) => send(sets.drops, [x + some() * 0.08, y, z + some() * 0.08], [0, -0.2, 0]),
      bubble: (x, y, z) => send(sets.bubbles, [x + some() * 0.12, y + some() * 0.1, z + 0.08], [some() * 0.12, 0.45 + rng.next() * 0.6, 0]),
    };
  });
  useFrame((_, delta) => {
    const pass = calmDelta(delta);
    const { drops, bubbles } = sets;
    for (let i = 0; i < DROPS * 3; i += 3) {
      if (drops.at[i + 1]! <= -0.05) continue;
      drops.speed[i + 1]! -= 9.8 * pass;
      for (let k = 0; k < 3; k += 1) drops.at[i + k]! += drops.speed[i + k]! * pass;
      if (drops.at[i + 1]! <= -0.05) drops.at[i + 1] = GONE;
    }
    for (let i = 0; i < BUBBLES * 3; i += 3) {
      if (bubbles.at[i + 1]! <= GONE) continue;
      bubbles.at[i]! += (bubbles.speed[i]! + 0.22 * Math.sin(clock.value * 7 + i)) * pass;
      bubbles.at[i + 1]! += bubbles.speed[i + 1]! * pass;
      if (bubbles.at[i + 1]! > -0.03) bubbles.at[i + 1] = GONE;
    }
    drops.geometry.getAttribute('position').needsUpdate = true;
    bubbles.geometry.getAttribute('position').needsUpdate = true;
  });
  return (
    <>
      <points geometry={sets.drops.geometry} material={sets.drops.material} frustumCulled={false} renderOrder={4} />
      <points geometry={sets.bubbles.geometry} material={sets.bubbles.material} frustumCulled={false} renderOrder={3} />
    </>
  );
}

/** Small things that drift in all sea water, and show how deep it is. */
export function Drifting() {
  const group = useRef<Group>(null);
  const { geometry, material } = useMemo(() => {
    const { next } = createRng('drift');
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(Float32Array.from({ length: 150 * 3 }, (_, i) => [(next() - 0.5) * 13, FLOOR * (0.05 + 0.95 * next()), -5.5 + next() * 5.6][i % 3]!), 3));
    return { geometry: made, material: new PointsMaterial({ map: glowTexture(), color: '#e8ffe9', size: 0.075, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending }) };
  }, []);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  useFrame(() => {
    const t = clock.value;
    group.current!.position.set(0.5 * Math.sin(t * 0.11), 0.16 * Math.sin(t * 0.17), 0.2 * Math.sin(t * 0.13));
  });
  return <group ref={group}><points geometry={geometry} material={material} /></group>;
}
