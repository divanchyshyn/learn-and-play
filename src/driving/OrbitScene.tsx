import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { AdditiveBlending, BufferAttribute, Color, ConeGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { Group } from 'three';
import { Model } from '../three';
import { UNMIRRORED } from '../three/layers';
import { flatSatellite, rock, satellite, station, telescope } from './orbit';
import { ageOf, alongOf, burnsAt, isSeen, lightUp, METEORS, newMeteor, PASSES, roundOf, ROW, sizeAt } from './passes';
import type { Pass } from './passes';
import type { Trip } from './trip';

/** What the rocket meets on its way through space, each at its own height. */

const SHAPES = { station, satellite, telescope, rock } as const;
/** How they lie, in radians, and how they turn in a second. */
const TURNS = [[0.95, 0.5, 0.25, 0.05], [0.8, 0.3, 0.5, -0.07], [-0.9, 1.9, -0.3, 0.04], [0.5, 2.6, 0.2, 0.06]] as const;
const LIES: Partial<Record<Pass['what'], readonly [number, number, number, number]>> = { station: [0.35, 0.5, 0.16, 0], telescope: [0.5, 0.9, 0.2, 0.03], rock: [0.4, 0, 0.7, 0.35] };

function row(): InstancedMesh {
  const mesh = new InstancedMesh(flatSatellite(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, emissive: '#aab4c4', emissiveIntensity: 0.25 }), ROW.many);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
/** Their tails, one cone each, white in front and fading behind. They lie along y, with the head at 0. */
function tails(): InstancedMesh {
  const shape = new ConeGeometry(1, 1, 7, 6, true).rotateX(Math.PI).translate(0, -0.5, 0);
  const place = shape.getAttribute('position');
  const colours = new Float32Array(place.count * 3);
  const [head, tail] = [new Color('#fff6dc'), new Color('#3fbf8a')];
  for (let i = 0; i < place.count; i += 1) {
    const back = Math.min(1, Math.abs(place.getY(i)));
    head.clone().lerp(tail, Math.min(1, back * 2.2)).multiplyScalar((1 - back) ** 2 * 1.6).toArray(colours, i * 3);
  }
  shape.setAttribute('color', new BufferAttribute(colours, 3));
  const mesh = new InstancedMesh(shape, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), METEORS);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.layers.set(UNMIRRORED);
  // After the painted sky.
  mesh.renderOrder = 16;
  return mesh;
}
const place = new Matrix4();
const [at, goes, size, back] = [new Vector3(), new Quaternion(), new Vector3(), new Vector3()];
const UP = new Vector3(0, 1, 0);
const drop = (mesh: InstancedMesh): void => {
  mesh.geometry.dispose();
  (mesh.material as MeshBasicMaterial).dispose();
  mesh.dispose();
};

export function Orbit({ trip }: { trip: RefObject<Trip> }) {
  const all = useRef<Group>(null);
  const pearls = useMemo(() => row(), []);
  const burning = useMemo(() => ({ mesh: tails(), each: Array.from({ length: METEORS }, () => ({ round: NaN, from: 0, one: newMeteor() })) }), []);
  /** When the rocket came within sight of each of them, and of the row. Below 0 it is not. */
  const began = useRef<Float64Array>(new Float64Array(PASSES.length + 1).fill(-1));
  useEffect(() => () => {
    drop(pearls);
    drop(burning.mesh);
  }, [pearls, burning]);
  /** Seconds it has been within sight, or below 0. */
  const since = (i: number, pass: Pass, y: number, time: number): number => {
    const times = began.current;
    if (!isSeen(pass, y)) times[i] = -1;
    else if (times[i]! < 0) times[i] = time;
    return times[i]! < 0 ? -1 : time - times[i]!;
  };
  useFrame(() => {
    const { hull: { x, z, heading }, level: { y }, time, calm } = trip.current;
    const each = all.current!.children;
    for (let i = 0; i < PASSES.length; i += 1) {
      const pass = PASSES[i]!;
      const one = each[i]!;
      const seconds = since(i, pass, y, time);
      // For those who prefer less movement it stands still half-way.
      const along = seconds < 0 ? null : calm ? 0 : alongOf(pass, seconds);
      const large = along === null ? 0 : sizeAt(pass, along, y);
      one.visible = large > 0;
      if (!one.visible) continue;
      one.position.set(x + pass.near[0] + pass.way[0] * along!, pass.y, z + pass.near[1] + pass.way[1] * along!);
      one.scale.setScalar(large * (pass.size ?? 1));
      const [a, b, c, spin] = LIES[pass.what] ?? TURNS[i % TURNS.length]!;
      one.rotation.set(a, b + (calm ? 0 : seconds * spin), c);
    }

    const seconds = since(PASSES.length, ROW, y, time);
    const first = seconds < 0 ? null : calm ? (ROW.many * ROW.apart) / 2 : alongOf(ROW, seconds);
    pearls.visible = first !== null;
    if (first !== null) {
      for (let i = 0; i < ROW.many; i += 1) {
        const along = first - i * ROW.apart;
        const large = sizeAt(ROW, along, y);
        pearls.setMatrixAt(i, place.makeScale(large, large, large).setPosition(x + ROW.near[0] + ROW.way[0] * along, ROW.y, z + ROW.near[1] + ROW.way[1] * along));
      }
      pearls.instanceMatrix.needsUpdate = true;
    }

    const { mesh } = burning;
    mesh.visible = !calm && burnsAt(y) > 0;
    if (!mesh.visible) return;
    for (let i = 0; i < METEORS; i += 1) {
      const own = burning.each[i]!;
      const { one } = own;
      const round = roundOf(i, time);
      if (own.round !== round) {
        own.round = round;
        // It stays at its height, and the rocket flies on.
        own.from = y;
        lightUp(one, i, round, heading);
      }
      const age = ageOf(i, time);
      const left = age / one.lasts;
      const bright = left >= 1 ? 0 : Math.sin(Math.PI * Math.sqrt(left)) * burnsAt(own.from + one.y);
      const far = one.speed * age;
      at.set(x + one.x + one.dx * far, own.from + one.y + one.dy * far, z + one.z + one.dz * far);
      goes.setFromUnitVectors(UP, back.set(one.dx, one.dy, one.dz));
      const wide = one.long > 200 ? 3.4 : 1.5;
      mesh.setMatrixAt(i, place.compose(at, goes, size.set(wide * bright, one.long * bright, wide * bright)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group ref={all}>
        {PASSES.map(({ what, km }) => <group key={km} visible={false}><Model make={SHAPES[what as keyof typeof SHAPES]} castShadow={false} receiveShadow={false} /></group>)}
      </group>
      <primitive object={pearls} />
      <primitive object={burning.mesh} />
    </>
  );
}
