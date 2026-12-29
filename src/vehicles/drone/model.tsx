import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { BufferGeometry, Group, MeshBasicMaterial } from 'three';
import { DoubleSide } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model } from '../../three/Model';
import type { Point } from '../../three/shapes';
import type { VehicleModel } from '../contract';
import { Painted } from '../repaint';
import { flight, speedAt, turnedAt } from './flight';
import {
  ANTENNA, antenna, ARM_TOPS, arms, battery, BATTERY_TOPS, bellyAt, body, camera, CAMERA_TOP, autopilot, cover, COVER_TOPS, cradle, DECK, float,
  gear, GEAR_TOPS, LIGHT_TOPS, LIGHTS, lights, loudspeaker, motors, parachute, PARACHUTE_TOP, RESTS, ROTOR, rotor, SEARCH_LAMPS, SEARCH_TOPS, searchlights, SPEAKER, TIPS, winch,
  white,
} from './parts';

const SECONDS = 19;
/** Half turns in a flight, so that the rotors stop where they stood. */
const HALF_TURNS = 130;

function Body({ colour }: { colour?: string }) {
  return <Painted make={body} from={white.colour} to={colour} />;
}

const HUBS: readonly Point[] = TIPS.map(([x, , z]) => [x, ROTOR.y, z]);
const rotors = (): BufferGeometry => mergeGeometries(HUBS.map((hub, i) => rotor(RESTS[i]!.way).rotateY(RESTS[i]!.turn).translate(...hub)));
const [left, right] = [() => rotor(1), () => rotor(-1)];

/** The rotors while it flies, with the grey disc that is seen when they are fast. */
function Rotors({ time }: { time: () => number }) {
  const hubs = useRef<(Group | null)[]>([]);
  const discs = useRef<(MeshBasicMaterial | null)[]>([]);
  useFrame(() => {
    const turn = turnedAt(time()) * HALF_TURNS * Math.PI;
    const speed = speedAt(time());
    RESTS.forEach(({ way, turn: rest }, i) => {
      hubs.current[i]!.rotation.y = rest + way * turn;
      discs.current[i]!.opacity = 0.2 * speed;
    });
  });
  const places = useMemo(() => HUBS.map((hub, i) => ({ hub, way: RESTS[i]!.way })), []);
  return places.map(({ hub, way }, i) => (
    <group key={i} position={[...hub]}>
      <group ref={(group) => { hubs.current[i] = group; }}><Model make={way > 0 ? left : right} /></group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.2, ROTOR.radius, 40]} />
        <meshBasicMaterial ref={(material) => { discs.current[i] = material; }} color="#2b2f33" transparent opacity={0} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  ));
}

const above = { around: 55, above: 36 };
const under = { around: 48, above: 6 };

export default {
  Body,
  painted: white.colour,
  cradle,
  waterline: -DECK,
  size: [10.2, 4, 10],
  dock: float,
  parts: {
    gear: { make: gear, hangs: GEAR_TOPS, beam: true, view: { around: 40, above: 10, size: 7 } },
    battery: { make: battery, hangs: BATTERY_TOPS, view: { ...above, size: 6 } },
    autopilot: { make: autopilot, hangs: [[1.52, 2.1, 0.25], [1.52, 2.1, -0.25]].map(([x, y, z]): Point => [x!, y!, z!]), view: { ...above, size: 5 } },
    // Lowered behind the tail, and then in between the skids.
    winch: { make: winch, hangs: [[-0.48, bellyAt(0), 0]], path: [[-4.6, 6, 0], [-4.6, 0, 0]], slides: true, view: { around: 25, above: 4, size: 6 } },
    camera: { make: camera, hangs: [CAMERA_TOP], path: [[2.6, 6, 0], [2.6, 0, 0]], slides: true, view: { ...under, size: 5 } },
    searchlights: { make: searchlights, hangs: SEARCH_TOPS, path: [[3, 6, 0], [3, 0, 0]], slides: true, view: { ...under, size: 5 }, lamps: SEARCH_LAMPS },
    loudspeaker: { make: loudspeaker, hangs: [[SPEAKER[0], SPEAKER[1] + 0.05, SPEAKER[2]]], path: [[0, 6, -2.6], [0, 0, -2.6]], slides: true, view: { around: 148, above: 8, size: 6 } },
    arms: { make: arms, hangs: ARM_TOPS, beam: true, view: { ...above, size: 8.5 } },
    motors: { make: motors, hangs: TIPS.map(([x, y, z]): Point => [x, y + 0.6, z]), beam: true, view: { ...above, size: 8.5 } },
    cover: { make: cover, hangs: COVER_TOPS, view: { ...above, size: 7 } },
    parachute: { make: parachute, hangs: [PARACHUTE_TOP], view: { ...above, size: 6 } },
    antenna: { make: antenna, hangs: [[ANTENNA.x, ANTENNA.top, 0]], view: { around: 50, above: 18, size: 6 } },
    rotors: { make: rotors, hangs: HUBS.map(([x, y, z]): Point => [x, y + 0.12, z]), beam: true, view: { ...above, size: 8.5 } },
    lights: { make: lights, hangs: LIGHT_TOPS, beam: true, view: { ...above, above: 24, size: 8.5 }, lamps: LIGHTS },
  },
  running: { parts: ['rotors'], Look: Rotors },
  launch: {
    seconds: SECONDS,
    pose: flight,
    sound: [
      { frequency: 48, to: 118, duration: 3.2, shape: 'sawtooth', volume: 0.05 },
      { frequency: 118, to: 104, delay: 3, duration: SECONDS - 5.5, shape: 'sawtooth', volume: 0.035 },
      { frequency: 104, to: 40, delay: SECONDS - 2.6, duration: 2.2, shape: 'sawtooth', volume: 0.035 },
    ],
    view: { size: [15, 8, 15], around: -36, above: 15 },
  },
} satisfies VehicleModel as VehicleModel;
