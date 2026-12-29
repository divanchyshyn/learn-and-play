import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group, InstancedMesh } from 'three';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../../maths/random';
import { Model } from '../../three/Model';
import type { VehicleModel } from '../contract';
import { Painted } from '../repaint';
import { bubblesAt, dive, turnedAt } from './dive';
import {
  air, AIR_TOPS, arm, ARM_TOPS, battery, BATTERY_TOPS, body, cradle, dome, DOME_TOPS, hatch, HATCH_TOP, LIGHT_TOPS, LIGHTS, lights, motor, MOTOR_TOP, PERISCOPE_TOP, periscope,
  PLANE_TOPS, planes, PROPELLER, propeller, RUDDER_TOP, rudders, SEAT_TOPS, seats, TANK_TOPS, tanks, tower, TOWER_TOPS, WATERLINE,
  yellow,
} from './parts';

const SECONDS = 32;
/** Fifths of a turn, so that the five blades stop as they stood. */
const FIFTHS = 210;
const BUBBLES = 70;

function Body({ colour }: { colour?: string }) {
  return <Painted make={body} from={yellow.colour} to={colour} />;
}
const mounted = () => propeller().translate(...PROPELLER);

/** Air that comes up around it. It lies on the sea, whatever the submarine does below. */
function Bubbles({ time }: { time: () => number }) {
  const mesh = useRef<InstancedMesh>(null);
  const spots = useMemo(() => {
    const rng = createRng(4);
    return Array.from({ length: BUBBLES }, () => ({ x: rng.next() * 9.5 - 5.2, z: (rng.next() + rng.next() - 1) * 2.6, size: 0.05 + rng.next() * 0.17, phase: rng.next(), pace: 40 + rng.next() * 50 }));
  }, []);
  const tools = useMemo(() => ({ inverse: new Matrix4(), one: new Matrix4(), place: new Vector3(), size: new Vector3(), upright: new Quaternion() }), []);
  useFrame(() => {
    const { inverse, one, place, size, upright } = tools;
    const parent = mesh.current!.parent!;
    parent.updateWorldMatrix(true, false);
    inverse.copy(parent.matrixWorld).invert();
    const much = bubblesAt(time());
    mesh.current!.visible = much > 0.01;
    spots.forEach((spot, i) => {
      place.set(spot.x, WATERLINE, spot.z).applyMatrix4(parent.matrixWorld).setY(0.01);
      // Each one swells up, and bursts.
      const s = spot.size * ((time() * spot.pace + spot.phase) % 1) ** 0.5 * much;
      one.compose(place, upright, size.set(s, s * 0.55, s)).premultiply(inverse);
      mesh.current!.setMatrixAt(i, one);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, BUBBLES]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial color="#e4eef0" roughness={0.15} transparent opacity={0.7} />
    </instancedMesh>
  );
}

function Running({ time }: { time: () => number }) {
  const hub = useRef<Group>(null);
  useFrame(() => {
    hub.current!.rotation.x = (-turnedAt(time()) * FIFTHS * Math.PI * 2) / 5;
  });
  return (
    <>
      <group position={[...PROPELLER]}><group ref={hub}><Model make={propeller} /></group></group>
      <Bubbles time={time} />
    </>
  );
}

const front = { around: 62, above: 14 };
const above = { around: 48, above: 32 };
const aft = { around: -48, above: 16 };

export default {
  Body,
  painted: yellow.colour,
  cradle,
  waterline: WATERLINE,
  size: [10.4, 5.8, 4.2],
  parts: {
    // From the side, in between the saddles.
    battery: { make: battery, hangs: BATTERY_TOPS, path: [[0, 5, 3.2], [0, 0, 3.2]], slides: true, view: { around: 32, above: 8, size: 6 } },
    tanks: { make: tanks, hangs: TANK_TOPS, view: { around: 40, above: 22, size: 8 } },
    seats: { make: seats, hangs: SEAT_TOPS, path: [[2.6, 6, 0], [2.6, 0, 0]], slides: true, view: { ...front, around: 74, size: 5 } },
    dome: { make: dome, hangs: DOME_TOPS, path: [[2.4, 6, 0], [2.4, 0, 0]], slides: true, view: { ...front, size: 6 } },
    rudders: { make: rudders, hangs: [RUDDER_TOP], path: [[-2.6, 6, 0], [-2.6, 0, 0]], slides: true, view: { ...aft, size: 6 } },
    motor: { make: motor, hangs: [MOTOR_TOP], path: [[-2, 6, 0], [-2, 0, 0]], slides: true, view: { ...aft, size: 5 } },
    propeller: { make: mounted, hangs: [[PROPELLER[0], PROPELLER[1] + 0.14, 0]], path: [[-1.8, 6, 0], [-1.8, 0, 0]], slides: true, view: { ...aft, around: -62, size: 5 } },
    planes: { make: planes, hangs: PLANE_TOPS, view: { ...above, size: 7 } },
    tower: { make: tower, hangs: TOWER_TOPS, view: { ...above, above: 16, size: 7 } },
    hatch: { make: hatch, hangs: [HATCH_TOP], view: { ...above, size: 5 } },
    periscope: { make: periscope, hangs: [PERISCOPE_TOP], view: { ...above, above: 10, size: 6 } },
    air: { make: air, hangs: AIR_TOPS, view: { ...aft, around: -30, above: 34, size: 5 } },
    arm: { make: arm, hangs: ARM_TOPS, path: [[2.2, 6, 0], [2.2, 0, 0]], slides: true, view: { ...front, around: 50, size: 6 } },
    lights: { make: lights, hangs: LIGHT_TOPS, view: { ...front, size: 6 }, lamps: LIGHTS },
  },
  running: { parts: ['propeller'], Look: Running },
  launch: {
    seconds: SECONDS,
    pose: dive,
    sound: [
      { frequency: 48, to: 70, delay: 7, duration: 7, shape: 'triangle', volume: 0.05 },
      { frequency: 70, to: 58, delay: 13.8, duration: 14, shape: 'triangle', volume: 0.05 },
      // The sonar, while nothing is seen.
      { frequency: 1180, delay: 17.5, duration: 1.4, shape: 'sine', volume: 0.03 },
      { frequency: 1180, delay: 20.5, duration: 1.4, shape: 'sine', volume: 0.03 },
    ],
    view: { size: [15, 8, 15], around: -34, above: 17 },
  },
} satisfies VehicleModel as VehicleModel;
