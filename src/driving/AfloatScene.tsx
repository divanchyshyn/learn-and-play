import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Euler, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { fishingBoat, Glow, Model, Wake } from '../three';
import { Gulls } from '../three/island/Movers';
import type { Lamp } from '../three/harbour/Lamps';
import { yacht } from '../three/island/things';
import { skin } from '../three/shapes';
import { simplify } from '../three/simplify';
import { finish, Solid } from '../three/solid';
import { Surface } from '../three/surface';
import { useReducedMotion } from '../ui';
import { buoys, ferry, fishFarm, islet, porpoise, salmon } from './afloat';
import { COURSES, courseAt, newTraffic, sail } from './traffic';
import type { Vessel } from './traffic';
import { FARM } from './world';

/** What lives on the fjord besides the player. */

interface Made {
  solid: BufferGeometry;
  panes?: BufferGeometry;
  lamps?: readonly Lamp[];
}

function Standing({ make, dark = false }: { make: () => Made; /** Nobody has put on the light. */ dark?: boolean }) {
  const made = useMemo(() => ({ ...make(), glass: new MeshBasicMaterial({ vertexColors: true }) }), [make]);
  useEffect(() => () => {
    made.solid.dispose();
    made.panes?.dispose();
    made.glass.dispose();
  }, [made]);
  useEffect(() => {
    made.glass.color.set(dark ? '#26343c' : '#ffffff');
  }, [made, dark]);
  return (
    <>
      <mesh geometry={made.solid} receiveShadow><Surface /></mesh>
      {made.panes && <mesh geometry={made.panes} material={made.glass} />}
      {made.lamps && <Glow lamps={made.lamps} size={3} />}
    </>
  );
}

const trawler = (): BufferGeometry => simplify(fishingBoat(), 0.17).scale(2, 2, 2);
/** Under sail: the yacht with its cloth up. */
const sailing = (): Made => {
  const cloth = { ...finish.painted('#e6e0d0', 0.1), roughness: 1 };
  const solid = new Solid().join(yacht(12, '#1f3f5c', true));
  for (const side of [1, -1]) {
    const sheet = (x0: number, x1: number, low: number, top: number, peak: number) => solid.add(skin((u, v, out) => {
      const f = side === 1 ? u : 1 - u;
      const x = x0 + (x1 - x0) * f * (1 - v);
      out.set(x + (peak - x0) * v, low + (top - low) * v, Math.sin(f * Math.PI) * (1 - v) * 0.7 + side * 0.012);
    }, 5, 5), cloth);
    sheet(1.05, -4, 2, 14, 1.1);
    sheet(5.6, 1.5, 1.3, 12.4, 1.4);
  }
  return { solid: solid.build(), lamps: [{ at: [1.2, 14.8, 0], colour: '#fff0d2' }] };
};

const BOAT_LAMPS: readonly Lamp[] = [{ at: [1, 7.8, 0], colour: '#fff0d2' }, { at: [0.6, 4.4, 1.6], colour: '#ffd9a0' }];

/** The other boats, wherever `traffic` has them. */
export function Vessels({ traffic, wakes = false }: { traffic: () => readonly Vessel[]; wakes?: boolean }) {
  const calm = useReducedMotion();
  const all = useRef<(Object3D | null)[]>([]);
  useFrame(({ clock }) => {
    traffic().forEach(({ at }, i) => {
      const one = all.current[i];
      if (!one) return;
      const { x, z, heading } = courseAt(COURSES[i]!, at);
      const time = calm ? 0 : clock.elapsedTime + i * 7;
      const small = COURSES[i]!.kind === 'ferry' ? 0.25 : 1;
      one.position.set(x, Math.sin(time * 0.8) * 0.07 * small, z);
      one.rotation.set(Math.sin(time * 0.7) * 0.03 * small, heading - Math.PI / 2, Math.sin(time * 0.9) * 0.014 * small, 'YXZ');
      // The wind leans on the sails.
      if (COURSES[i]!.kind === 'sailing') one.rotation.x += 0.09;
    });
  });
  const stern = () => {
    const { at, way, speed } = traffic()[0]!;
    const course = COURSES[0]!;
    const { x, z, heading } = courseAt(course, at);
    const back = -way * (course.half - 1.5);
    return { x: x + Math.sin(heading) * back, z: z + Math.cos(heading) * back, heading, speed: (speed / course.speed) * 0.8 };
  };
  return (
    <>
      {COURSES.map(({ kind }, i) => (
        <group key={i} ref={(one) => { all.current[i] = one; }}>
          {kind === 'ferry' && <Standing make={ferry} />}
          {kind === 'sailing' && <Standing make={sailing} />}
          {kind === 'fishing' && (
            <>
              <Model make={trawler} castShadow={false} />
              <Glow lamps={BOAT_LAMPS} size={2.4} />
              {i === 1 && <Gulls x={-6} y={6} z={0} wide={9} />}
            </>
          )}
        </group>
      ))}
      {wakes && <Wake follow={stern} wide={3.6} />}
    </>
  );
}

/** The same boats where nobody else is out: they never have to wait. */
export function PassingBy() {
  const calm = useReducedMotion();
  const traffic = useRef<Vessel[]>(newTraffic());
  useFrame((_, delta) => {
    if (!calm) traffic.current = traffic.current.map((vessel, i) => sail(COURSES[i]!, vessel, [], Math.min(delta, 0.1)));
  });
  return <Vessels traffic={() => traffic.current} />;
}

/** The fish farm, the buoys and the islet. The light in the cabin is on once it is found. */
export function Moorings({ lit }: { lit: boolean }) {
  return (
    <>
      <Standing make={fishFarm} />
      <Standing make={buoys} />
      <Standing make={islet} dark={!lit} />
      <Leaping />
    </>
  );
}

/** Many of the same, moved together. `pose` puts each of them in its place at a time. */
function Shoal({ make, count, still, pose }: { make: () => BufferGeometry; count: number; still: number; pose: (i: number, time: number, at: Vector3, turn: Euler) => void }) {
  const calm = useReducedMotion();
  const shape = useMemo(() => make(), [make]);
  useEffect(() => () => shape.dispose(), [shape]);
  const mesh = useRef<InstancedMesh>(null);
  const own = useMemo(() => ({ at: new Vector3(), turn: new Euler(0, 0, 0, 'YZX'), q: new Quaternion(), one: new Vector3(1, 1, 1), m: new Matrix4() }), []);
  const camera = useThree((state) => state.camera);
  // Too small for the mirror in the sea.
  useEffect(() => camera.layers.enable(1), [camera]);
  useFrame(({ clock }) => {
    for (let i = 0; i < count; i += 1) {
      pose(i, calm ? still : clock.elapsedTime, own.at, own.turn);
      mesh.current!.setMatrixAt(i, own.m.compose(own.at, own.q.setFromEuler(own.turn), own.one));
    }
    mesh.current!.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[shape, undefined, count]} frustumCulled={false} layers={1}><Surface /></instancedMesh>;
}

/** The middle of the ring the porpoises swim in, how wide it is, and seconds from one breath to the next. */
const POD = { x: 32, z: -112, wide: 24, round: 58, breath: 5.2 } as const;
const swims = (i: number, time: number, at: Vector3, turn: Euler): void => {
  const angle = -(time / POD.round) * Math.PI * 2 + i * 0.13;
  const wide = POD.wide + (i % 2) * 2.4;
  const phase = ((time + i * 1.3) / POD.breath) * Math.PI * 2;
  // Up in an arc, and then a while below.
  at.set(POD.x + Math.cos(angle) * wide, -0.95 + Math.sin(phase) * 1.05, POD.z + Math.sin(angle) * wide);
  turn.set(0, -angle + Math.PI / 2, Math.cos(phase) * 0.42);
};
export const Porpoises = () => <Shoal make={porpoise} count={3} still={1.1} pose={swims} />;

const leaps = (i: number, time: number, at: Vector3, turn: Euler): void => {
  const round = 3.4 + i * 0.9;
  const [times, t] = [Math.floor(time / round), (time % round) / 1.1];
  const { x, z } = FARM.rings[(times * 3 + i) % FARM.rings.length]!;
  const [way, far] = [times * 2.4 + i, ((times * 0.37 + i * 0.21) % 1) * 5];
  const along = MathUtils.lerp(-0.8, 0.8, t);
  at.set(x + Math.cos(way) * far + Math.cos(way * 3) * along, t > 1 ? -3 : -0.4 + Math.sin(t * Math.PI) * 1.5, z + Math.sin(way) * far - Math.sin(way * 3) * along);
  turn.set(0, way * 3, Math.cos(t * Math.PI) * 0.9);
};
/** Salmon that jump inside the rings. */
const Leaping = () => <Shoal make={salmon} count={4} still={0.5} pose={leaps} />;
