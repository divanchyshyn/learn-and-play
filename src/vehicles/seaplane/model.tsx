import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { BufferGeometry, Group, MeshBasicMaterial } from 'three';
import { DoubleSide, MathUtils } from 'three';
import type { Trip } from '../../driving/trip';
import { Model } from '../../three/Model';
import { useReducedMotion } from '../../ui/useReducedMotion';
import type { VehicleModel } from '../contract';
import { Painted } from '../repaint';
import { flight, speedAt, turnedAt } from './flight';
import { drive } from './fly';
import {
  antenna, ANTENNA_TOPS, body, cowling, COWLING_TOPS, cradle, engine, ENGINE_TOP, fin, FIN_TOP, FLAP_TOPS, flaps, FLOAT_TOPS, floats, instruments, LIGHT_TOPS, LIGHTS, lights,
  PANEL_TOPS, PROPELLER, propeller, RUDDER_TOPS, rudders, SEAT_TOPS, seats, TAIL_TOPS, tailplane, WATERLINE, WINDOW_TOPS, windows, wing, WING_TOPS,
  red,
} from './parts';

const SECONDS = 30;
/** Thirds of a turn, so that the three blades stop as they stood. */
const THIRDS = 220;

function Body({ colour }: { colour?: string }) {
  return <Painted make={body} from={red.colour} to={colour} />;
}

const mounted = (): BufferGeometry => propeller().translate(...PROPELLER);

/** The propeller while it flies, with the grey disc that is seen when it is fast. `turned` is in radians. */
function Spinning({ turned, speedOf }: { turned: (delta: number) => number; speedOf: () => number }) {
  const hub = useRef<Group>(null);
  const disc = useRef<MeshBasicMaterial>(null);
  useFrame((_, delta) => {
    hub.current!.rotation.x = turned(delta);
    disc.current!.opacity = 0.2 * speedOf();
  });
  return (
    <group position={[...PROPELLER]}>
      <group ref={hub}><Model make={propeller} /></group>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <ringGeometry args={[0.15, 1.25, 40]} />
        <meshBasicMaterial ref={disc} color="#2b2f33" transparent opacity={0} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  );
}

function Propeller({ time }: { time: () => number }) {
  return <Spinning turned={() => (turnedAt(time()) * THIRDS * Math.PI * 2) / 3} speedOf={() => speedAt(time())} />;
}

/** Radians a second at full power. */
const FAST = 26;
function Live({ trip }: { trip: () => Trip }) {
  const calm = useReducedMotion();
  const now = useRef({ speed: 0, turned: 0 });
  const turned = (delta: number): number => {
    const seconds = Math.min(delta, 0.1);
    const { power, level } = trip();
    // Without the engine the wind turns it while it is in the air.
    const goal = power === null ? (level.y - (level.water ?? 0) > 0.5 ? 0.25 : 0) : 0.45 + 0.55 * power;
    now.current.speed = MathUtils.damp(now.current.speed, goal, 1.8, seconds);
    if (!calm) now.current.turned += now.current.speed * FAST * seconds;
    return now.current.turned;
  };
  return <Spinning turned={turned} speedOf={() => now.current.speed} />;
}

const above = { around: 52, above: 34 };
const front = { around: 62, above: 14 };
const aft = { around: -38, above: 20 };

export default {
  Body,
  painted: red.colour,
  cradle,
  wagon: { side: 1.9, from: -3.2, to: 3.2, wheels: [-2.6, -0.9, 0.9, 2.6], across: [-2, 0, 2] },
  waterline: WATERLINE,
  size: [10, 4.9, 14.2],
  parts: {
    floats: { make: floats, hangs: FLOAT_TOPS, beam: true, view: { around: 42, above: 12, size: 9 } },
    // Lowered in front of the nose, and then back to it.
    engine: { make: engine, hangs: [ENGINE_TOP], path: [[2.4, 6, 0], [2.4, 0, 0]], slides: true, view: { ...front, size: 5 } },
    seats: { make: seats, hangs: SEAT_TOPS, view: { ...above, size: 6 } },
    panel: { make: instruments, hangs: PANEL_TOPS, view: { around: -35, above: 42, size: 6 } },
    windows: { make: windows, hangs: WINDOW_TOPS, view: { ...front, size: 7 } },
    cowling: { make: cowling, hangs: COWLING_TOPS, path: [[2.4, 6, 0], [2.4, 0, 0]], slides: true, view: { ...front, size: 6 } },
    propeller: { make: mounted, hangs: [[PROPELLER[0], PROPELLER[1] + 1.24, 0]], path: [[2, 6, 0], [2, 0, 0]], slides: true, view: { ...front, size: 6 } },
    wing: { make: wing, hangs: WING_TOPS, beam: true, view: { ...above, above: 26, size: 11 } },
    flaps: { make: flaps, hangs: FLAP_TOPS, beam: true, view: { ...aft, above: 30, size: 11 } },
    tailplane: { make: tailplane, hangs: TAIL_TOPS, view: { ...aft, size: 7 } },
    fin: { make: fin, hangs: [FIN_TOP], view: { ...aft, size: 7 } },
    // Under the tail from behind.
    rudders: { make: rudders, hangs: RUDDER_TOPS, path: [[-3.2, 6, 0], [-3.2, 0, 0]], slides: true, view: { ...aft, above: 10, size: 7 } },
    antenna: { make: antenna, hangs: ANTENNA_TOPS, view: { ...above, above: 20, size: 8 } },
    lights: { make: lights, hangs: LIGHT_TOPS, beam: true, view: { ...above, above: 20, size: 11 }, lamps: LIGHTS },
  },
  running: { parts: ['propeller'], Look: Propeller, Live },
  drive,
  launch: {
    seconds: SECONDS,
    pose: flight,
    sound: [
      { frequency: 34, to: 62, delay: 3, duration: 5, shape: 'sawtooth', volume: 0.04 },
      { frequency: 62, to: 92, delay: 7.8, duration: 5, shape: 'sawtooth', volume: 0.05 },
      { frequency: 92, to: 80, delay: 12.6, duration: 10.5, shape: 'sawtooth', volume: 0.035 },
      { frequency: 80, to: 30, delay: 23, duration: 5.5, shape: 'sawtooth', volume: 0.035 },
    ],
    view: { size: [19, 9, 19], around: -30, above: 13 },
  },
} satisfies VehicleModel as VehicleModel;
