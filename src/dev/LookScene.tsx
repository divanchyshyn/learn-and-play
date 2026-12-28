import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { CanvasTexture, DoubleSide } from 'three';
import type { BufferGeometry, Group, Vector3 } from 'three';
import { Hills } from '../three/harbour/Hills';
import { Floodlight, Glow } from '../three/harbour/Lamps';
import { container, cranePortal, craneTop, hook, lampMast, mooring, quayLadder, quayTyre, shed, shedInside } from '../three/harbour/models';
import { bar, beam, box, cable, rod } from '../three/shapes';
import type { Point } from '../three/shapes';
import { finish, Solid } from '../three/solid';
import { FitCamera, paint, Stage } from '../three';
import type { Look } from '../three';
import { CastConcrete, Surface } from '../three/surface';
import { Water } from '../three/Water';
import { useLook } from '../three/LookContext';
import { hullPaint, hullShell, shell } from '../vehicles/tugboat/hull';
import { bollards, deckhouse, fenders, fittedHull, funnel, nozzle, PROPELLER, propellerBlades, rudder, wheelhouse } from '../vehicles/tugboat/parts';
import { useReducedMotion } from '../ui';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const QUAY = 2;
/** The slip goes from the ground at z = 9 down into the sea. */
const SLOPE = 1 / 14;
const slip = (z: number): number => QUAY - (9 - z) * SLOPE;

/** Soft darkness under something large, where little of the sky is seen. */
function Shade({ position, rotation, size, strength = 0.75 }: { position: Point; rotation: Point; size: [number, number]; strength?: number }) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d')!;
    const pixels = context.createImageData(128, 128);
    const soft = (t: number) => { const v = Math.min(1, Math.max(0, (1 - Math.abs(t * 2 - 1)) / 0.5)); return v * v * (3 - 2 * v); };
    for (let i = 0; i < 128 * 128; i += 1) pixels.data[i * 4 + 3] = 255 * soft((i % 128) / 127) * soft(Math.floor(i / 128) / 127);
    context.putImageData(pixels, 0, 0);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[...position]} rotation={[...rotation]}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} transparent opacity={strength} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

function Inside() {
  const { lamps } = useLook();
  const geometry = useMemo(() => shedInside(), []);
  return (
    <mesh geometry={geometry} position={[21, QUAY, -3]} receiveShadow>
      <Surface emissive="#ffb865" emissiveIntensity={0.03 + 0.2 * lamps} />
    </mesh>
  );
}

function Model({ make, ...group }: { make: () => BufferGeometry; position?: Point; rotation?: Point }) {
  const geometry = useMemo(() => make(), [make]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={group.position as [number, number, number]} rotation={group.rotation as [number, number, number]} castShadow receiveShadow>
      <Surface />
    </mesh>
  );
}

function ground(): BufferGeometry {
  const block = (x0: number, x1: number, z0: number, z1: number) => bar(x1 - x0, 6, z1 - z0).translate((x0 + x1) / 2, QUAY - 3, (z0 + z1) / 2);
  const ramp = beam([0, slip(9) - 0.5, 9], [0, slip(-46) - 0.5, -46], 9.98, 1);
  return mergeGeometries([block(5, 90, -20, 90), block(-9, -5, -20, 9), block(-9, 5, 9, 90), ramp]);
}

/** Rails, cradle, blocks and everything small on the quay, welded together. */
function yard(): BufferGeometry {
  const solid = new Solid();
  const yellow = finish.painted(paint.safetyYellow, 0.6);
  for (const x of [-1.9, 1.9]) solid.add(beam([x, slip(9) + 0.05, 9], [x, slip(-44) + 0.05, -44], 0.13, 0.16), finish.darkSteel);
  // Timber edge with yellow paint along the quay.
  const old = { ...finish.timber, colour: '#6f6656' };
  const edge = (from: Point, to: Point) => {
    solid.add(beam(from, to, 0.28, 0.26), old);
    // Steel dogs that hold it, every two metres.
    const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
    const count = Math.floor(Math.hypot(dx, dz) / 2.4);
    for (let i = 0; i <= count; i += 1) {
      solid.add(bar(dz ? 0.34 : 0.34, 0.04, 0.34).translate(from[0] + (dx * i) / count, from[1] + 0.135, from[2] + (dz * i) / count), i % 2 ? yellow : finish.darkSteel);
    }
  };
  edge([-8.87, QUAY + 0.13, -20], [-8.87, QUAY + 0.13, 40]);
  edge([5.2, QUAY + 0.13, -19.87], [60, QUAY + 0.13, -19.87]);
  edge([-8.8, QUAY + 0.13, -19.87], [-5.1, QUAY + 0.13, -19.87]);
  // Crane rails.
  for (const z of [-15.6, -10.4]) solid.add(beam([8, QUAY + 0.03, z], [40, QUAY + 0.03, z], 0.1, 0.14), finish.steel);
  const put = (piece: BufferGeometry, x: number, z: number) => piece.translate(x, QUAY, z);
  // Drums, gas bottles, a stack of plates and timber.
  for (const [x, z, colour] of [[7.1, 3.4, '#27506a'], [7.8, 3.1, '#27506a'], [7.5, 3.85, '#8a2a1c']] as const) {
    solid.add(put(box(0.02, 0.02, 0.02), x, z), finish.steel);
    solid.add(rod([x, QUAY, z], [x, QUAY + 0.88, z], 0.29, 18), finish.painted(colour, 0.8));
    for (const y of [0.29, 0.58, 0.87]) solid.add(rod([x, QUAY + y - 0.015, z], [x, QUAY + y + 0.015, z], 0.305, 18), finish.painted(colour, 0.8));
  }
  for (let layer = 0; layer < 4; layer += 1) {
    for (let i = 0; i < 4; i += 1) solid.add(put(box(0.28, 0.26, 3.4, 0.02), -7 + i * 0.31, 3 + (layer % 2) * 0.12).translate(0, 0.16 + layer * 0.28, 0), finish.timber);
  }
  for (let i = 0; i < 5; i += 1) solid.add(put(bar(2.4, 0.025, 1.3), 8.4 + i * 0.03, 7.5 - i * 0.02).translate(0, 0.14 + i * 0.03, 0), finish.darkSteel);
  for (const z of [7, 8]) solid.add(put(bar(2.4, 0.12, 0.12), 8.4, z).translate(0, 0.06, 0), finish.timber);
  // A coil of rope.
  solid.add(cable(Array.from({ length: 80 }, (_, i): Point => [-6.6 + Math.cos(i * 0.5) * (0.42 + (i % 13) * 0.012), QUAY + 0.05 + Math.floor(i / 13) * 0.075, -3.4 + Math.sin(i * 0.5) * (0.42 + (i % 13) * 0.012)]), 0.04, 420, 6), finish.rope);
  for (const z of [-17, -8, 1, 12]) solid.add(quayTyre().translate(-9, QUAY, z), finish.rubber);
  solid.add(quayLadder(3.2).translate(-9, QUAY, -4), yellow);
  for (const z of [-14, 5, 17]) solid.add(put(mooring(), -8, z), finish.darkSteel);
  return solid.build();
}

/** The cradle that carries the boat down the slip, in the boat's own directions. */
/** Where the shell is, and how steep, `h` of the way up at this place along the boat. */
function rests(x: number, h: number): { at: Vector3; steep: number } {
  const s = (x + 8.6) / 17.2;
  const [at, next] = [shell(s, h), shell(s, h + 0.03)];
  return { at, steep: Math.atan2(next.y - at.y, next.z - at.z) };
}

function cradle(): BufferGeometry {
  const solid = new Solid();
  const green = finish.painted('#3d5a4e', 0.8);
  for (const z of [-1.9, 1.9]) {
    solid.add(beam([-6.4, -0.62, z], [6, -0.62, z], 0.34, 0.3), green);
    for (let x = -5.8; x <= 5.8; x += 1.9) solid.add(rod([x, -0.92, z - 0.09], [x, -0.92, z + 0.09], 0.2, 14), finish.darkSteel);
  }
  for (const x of [-4.6, -1.6, 1.4, 4.4]) {
    solid.add(beam([x, -0.42, -2.7], [x, -0.42, 2.7], 0.3, 0.26), green);
    solid.add(box(0.36, 0.34, 0.9, 0.02).translate(x, -0.14, 0), finish.timber);
    const { at, steep } = rests(x, x > 4 ? 0.3 : 0.12);
    const [reach, height] = [Math.min(at.z + 0.1, 2.6), at.y - 0.16];
    for (const side of [1, -1]) {
      solid.add(beam([x, -0.4, reach * side], [x, height, reach * side], 0.2, 0.2), green);
      solid.add(beam([x, -0.4, (reach - 0.9) * side], [x, height - 0.2, (reach - 0.05) * side], 0.12, 0.12), green);
      solid.add(box(0.9, 0.16, 0.55, 0.02).rotateX(-steep * side).translate(x, at.y - 0.09, (at.z + 0.06) * side), finish.timber);
    }
  }
  return solid.build();
}

const TILT = Math.atan(SLOPE);
const BOAT_Z = -4;

function Boat() {
  const skinned = useMemo(() => ({ shell: hullShell(), ...hullPaint('HAVØRN', 'BERGEN') }), []);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    void document.fonts?.load("600 40px 'Lexend Variable'").then(() => invalidate());
  }, [invalidate]);
  return (
    <group position={[0, slip(BOAT_Z) + 1.24, BOAT_Z]} rotation={[-TILT, 0, 0]}>
      <group rotation={[0, -Math.PI / 2, 0]}>
        <mesh geometry={skinned.shell} castShadow receiveShadow>
          <meshPhysicalMaterial map={skinned.colour} bumpMap={skinned.relief} bumpScale={2.2} roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.25} side={DoubleSide} />
        </mesh>
        <Model make={fittedHull} />
        <Model make={deckhouse} />
        <Model make={wheelhouse} />
        <Model make={bollards} />
        <Model make={fenders} />
        <Model make={nozzle} />
        <Model make={rudder} />
        <Model make={propellerBlades} position={[PROPELLER.x, PROPELLER.y, 0]} />
        <Model make={cradle} />
      </group>
    </group>
  );
}

const HOOK_AT: Point = [0, 15.2, -7.4];
const hookMade = () => hook(9.5);

function Load() {
  const swinging = useRef<Group>(null);
  const calm = useReducedMotion();
  useFrame(({ clock }) => {
    if (!swinging.current || calm) return;
    swinging.current.rotation.z = Math.sin(clock.elapsedTime * 0.7) * 0.012;
    swinging.current.rotation.x = Math.sin(clock.elapsedTime * 0.53) * 0.009;
  });
  return (
    <group ref={swinging} position={[HOOK_AT[0], HOOK_AT[1] + 9.4, HOOK_AT[2]]}>
      <group position={[0, -9.4, 0]}>
        <Model make={hookMade} />
        <Model make={slung} position={[0, -3.9, 0]} rotation={[0, -Math.PI / 2, 0]} />
      </group>
    </group>
  );
}

function slung(): BufferGeometry {
  const solid = new Solid();
  for (const z of [-0.35, 0.35]) solid.add(rod([0.02, 2.36, z], [0, 3.8, 0], 0.02, 5), finish.steel);
  return mergeGeometries([funnel(), solid.build()]);
}

const CRANE_AT: Point = [13.4, QUAY, -13];
const craneTurn = Math.atan2(-(HOOK_AT[2] - CRANE_AT[2]), HOOK_AT[0] - CRANE_AT[0]);
const boxes = [
  ['#7c3426', [17, QUAY, 9], 0.06], ['#28566b', [17.3, QUAY + 2.59, 9.1], 0.03], ['#8b8f88', [17.4, QUAY, 12.2], 0.02],
] as const;
const MASTS: { at: Point; turn: number; to: Point }[] = [
  { at: [7, QUAY, -3], turn: Math.PI, to: [0, 3, -4] },
  { at: [7, QUAY, 11], turn: 2.4, to: [0, 3, 3] },
];
const GLOWS: Point[] = MASTS.map(({ at }) => [at[0] + (at[0] > 0 ? -0.3 : 0.3), at[1] + 8.4, at[2]]);

function Placed({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

function View() {
  const aspect = useThree((state) => state.size.width / state.size.height);
  return aspect < 0.8
    ? <FitCamera size={[8.6, 15, 9]} center={[0.2, 7, -3]} around={-37} above={7} margin={1.05} orbit />
    : <FitCamera size={[15, 13, 14]} center={[1.5, 6.6, -4]} around={-42} above={7} margin={1} orbit />;
}

function Meter({ onCount }: { onCount?: (text: string) => void }) {
  const gl = useThree((state) => state.gl);
  useFrame(() => {
    if (onCount) window.__draws = gl.info.render;
  });
  return null;
}
declare global {
  interface Window { __draws?: { calls: number; triangles: number } }
}

export default function LookScene({ look }: { look: Look }) {
  return (
    <Stage label="En slepebåt på slippen i havna" look={look} shadowReach={26}>
      <View />
      <Meter onCount={() => undefined} />
      <Water />
      <Hills />
      <mesh geometry={useMemo(() => ground(), [])} receiveShadow castShadow>
        <CastConcrete />
      </mesh>
      <Model make={yard} />
      <Boat />
      <Shade position={[0, slip(-4) + 0.03, -4]} rotation={[-Math.PI / 2 - Math.atan(SLOPE), 0, 0]} size={[9, 21]} />
      <Load />
      <Placed>
        <group position={[...CRANE_AT]}>
          <Model make={cranePortal} />
          <Model make={craneTop} rotation={[0, craneTurn, 0]} />
        </group>
      </Placed>
      <Model make={shed} position={[21, QUAY, -3]} />
      <Inside />
      {boxes.map(([colour, at, turn]) => <Box key={colour} colour={colour} at={at} turn={turn} />)}
      {MASTS.map(({ at, turn }) => <Model key={at[0]} make={lampMast} position={at} rotation={[0, turn, 0]} />)}
      <Glow at={GLOWS} size={3.4} />
      {MASTS.map(({ at, to }) => <Floodlight key={at[0]} at={[at[0], at[1] + 8.3, at[2]]} to={to} />)}
    </Stage>
  );
}

function Box({ colour, at, turn }: { colour: string; at: Point; turn: number }) {
  const make = useMemo(() => () => container(colour), [colour]);
  return <Model make={make} position={at} rotation={[0, turn, 0]} />;
}
