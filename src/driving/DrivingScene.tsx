import { useFrame } from '@react-three/fiber';
import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { Group } from 'three';
import { useLanguage, useWords } from '../language/useLanguage';
import { ChaseCamera, Crane, CRANE_AT, Harbour, Model, moored, Stage, StillShadows, Wake } from '../three';
import type { Point } from '../three';
import { useReducedMotion } from '../ui';
import type { Drive, Helm, VehicleModel } from '../vehicles/contract';
import { Afloat, Building } from '../vehicles/HarbourScene';
import type { InBuild, InHarbour } from '../vehicles/inHarbour';
import { useVehicle, VehicleBody } from '../vehicles/VehicleScene';
import { along } from './floating';
import type { Hull } from './floating';
import { ROCKS, yard } from './models';
import { advance, newTrip } from './trip';
import type { Trip } from './trip';
import { WORDS } from './words';
import type { Round } from './world';

/** The camera is never close, so corners nearer each other than this can be one. */
const GRID = 0.05;

const atBerth = (berth: number): Hull => {
  const { position: [x, , z], heading } = moored(berth, 0);
  return { x, z, heading: (heading * Math.PI) / 180, vx: 0, vz: 0, spin: 0 };
};

interface Props extends InHarbour {
  helm: RefObject<Helm>;
  /** The others, at their berths, and what is on the slip. */
  others: readonly InHarbour[];
  building: InBuild | null;
  /** What is in the way besides the fjord itself. */
  there: readonly Round[];
  /** It touched something, this hard. */
  onBump: (speed: number) => void;
  onReady?: (ready: boolean) => void;
}

function Sailing({ model, drive, trip, helm, there, parts, colour, onBump }: Pick<Props, 'helm' | 'there' | 'parts' | 'colour' | 'onBump'> & { model: VehicleModel; drive: Drive; trip: RefObject<Trip> }) {
  const calm = useReducedMotion();
  const place = useRef<Group>(null);
  useFrame((_, delta) => {
    const now = trip.current;
    const hardest = advance(now, drive, helm.current, there, Math.min(delta, 0.1));
    if (hardest > 0.5) onBump(hardest);
    const { position, heading, tilt, roll = 0 } = drive.pose(now.hull, now.time, calm);
    place.current!.position.set(...position);
    place.current!.rotation.set(-tilt, (heading * Math.PI) / 180, roll, 'YXZ');
  }, -1);
  return (
    <group ref={place}>
      <group rotation={[0, -Math.PI / 2, 0]}><VehicleBody model={model} parts={parts} colour={colour} grid={GRID} /></group>
    </group>
  );
}

function Fjord({ vehicle, trip, others, building, ...sailing }: Props & { trip: RefObject<Trip> }) {
  const model = useVehicle(vehicle);
  const calm = useReducedMotion();
  const drive = model.drive!;
  const followed = () => {
    const { x, z, heading } = trip.current.hull;
    return { x, y: 0, z, heading };
  };
  const stern = () => {
    const { hull } = trip.current;
    return { x: hull.x + Math.sin(hull.heading) * drive.wake.stern, z: hull.z + Math.cos(hull.heading) * drive.wake.stern, heading: hull.heading, speed: along(hull) / drive.topSpeed };
  };
  return (
    <>
      <Sailing {...sailing} model={model} drive={drive} trip={trip} />
      <ChaseCamera follow={followed} {...drive.view} stiff={calm} />
      <Wake follow={stern} wide={drive.wake.wide} />
      <StillShadows moving every={2} />
      <Harbour />
      <Crane at={CRANE_AT} hook={[3, 15, -9]} />
      <Model make={yard} />
      {ROCKS.map((make, i) => <Model key={i} make={make} />)}
      {building && <Building {...building} />}
      {others.map((other) => <Afloat key={other.vehicle.slug} {...other} />)}
    </>
  );
}

/** The fjord, with the vehicle that is out on it, seen from behind. */
export default function DrivingScene(props: Props) {
  const { vehicle, berth, onReady } = props;
  const language = useLanguage();
  const t = useWords(WORDS);
  const trip = useRef<Trip>(newTrip(atBerth(berth)));
  const middle = useCallback((): Point => [trip.current.hull.x, 0, trip.current.hull.z], []);
  useEffect(() => {
    // So that a test can put it somewhere. Not on the site.
    if (import.meta.env.MODE === 'demo') Object.assign(window, { trip });
  }, []);
  return (
    <Stage label={t.scene(vehicle.title[language])} shadowReach={44} shadowsFollow={middle} onReady={onReady}>
      <Fjord {...props} trip={trip} />
    </Stage>
  );
}
