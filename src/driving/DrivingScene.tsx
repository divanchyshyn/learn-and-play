import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { Group } from 'three';
import { useLanguage, useWords } from '../language/useLanguage';
import { ChaseCamera, Crane, CRANE_AT, Harbour, Model, Stage, StillShadows, Wake } from '../three';
import type { Point } from '../three';
import { fuelIn, progress } from '../progress';
import { useReducedMotion } from '../ui';
import type { Drive, Helm, VehicleModel } from '../vehicles/contract';
import { Afloat, Building } from '../vehicles/HarbourScene';
import type { InBuild, InHarbour } from '../vehicles/inHarbour';
import { useVehicle, VehicleBody } from '../vehicles/VehicleScene';
import { along } from './floating';
import { ROCKS, yard } from './models';
import { Barge, Lamp, Seals, Wreck } from './PlacesScene';
import { advance } from './trip';
import type { Trip } from './trip';
import { WORDS } from './words';
import type { Place, Round } from './world';

/** The camera is never close, so corners nearer each other than this can be one. */
const GRID = 0.05;

interface Props extends InHarbour {
  trip: RefObject<Trip>;
  helm: RefObject<Helm>;
  /** The others, at their berths, and what is on the slip. */
  others: readonly InHarbour[];
  building: InBuild | null;
  /** What is in the way besides the fjord itself. */
  there: readonly Round[];
  /** The places the player knows. */
  found: readonly string[];
  /** Another number each time it is towed home, so that the camera and the foam start again there. */
  towed: number;
  /** It has used so many whole millilitres more. */
  onBurn: (ml: number) => void;
  /** It is at a place, or touches it. */
  onPlace: (place: Place) => void;
  /** It touched something, this hard. */
  onBump: (speed: number) => void;
  onReady?: (ready: boolean) => void;
}

/** Used fuel is written down when it is this much, about once a second. */
const SAVED_ML = 100;

function Sailing({ vehicle, model, drive, trip, helm, there, parts, colour, onBurn, onPlace, onBump }: Pick<Props, 'vehicle' | 'trip' | 'helm' | 'there' | 'parts' | 'colour' | 'onBurn' | 'onPlace' | 'onBump'> & { model: VehicleModel; drive: Drive }) {
  const calm = useReducedMotion();
  const place = useRef<Group>(null);
  useFrame((_, delta) => {
    const now = trip.current;
    const fuel = fuelIn(progress.store.getState().vehicles[vehicle.slug]);
    const { bump, place: here } = advance(now, drive, helm.current, there, Math.min(delta, 0.1), fuel);
    if (bump > 0.5) onBump(bump);
    if (here) onPlace(here);
    const whole = Math.floor(now.burnt);
    if (whole >= Math.min(SAVED_ML, fuel) && whole > 0) {
      now.burnt -= whole;
      onBurn(whole);
    }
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

function Fjord({ trip, others, building, found, towed, ...sailing }: Props) {
  const model = useVehicle(sailing.vehicle);
  const calm = useReducedMotion();
  const drive = model.drive!;
  const followed = () => {
    const { hull } = trip.current;
    return { x: hull.x, y: 0, z: hull.z, heading: hull.heading, moves: Math.abs(along(hull)) > 0.6 };
  };
  const stern = () => {
    const { hull } = trip.current;
    return { x: hull.x + Math.sin(hull.heading) * drive.wake.stern, z: hull.z + Math.cos(hull.heading) * drive.wake.stern, heading: hull.heading, speed: along(hull) / drive.topSpeed };
  };
  return (
    <>
      <Sailing {...sailing} model={model} drive={drive} trip={trip} />
      <ChaseCamera key={`camera ${towed}`} follow={followed} {...drive.view} stiff={calm} />
      <Wake key={`wake ${towed}`} follow={stern} wide={drive.wake.wide} />
      <StillShadows moving every={2} />
      <Harbour />
      <Crane at={CRANE_AT} hook={[3, 15, -9]} />
      <Model make={yard} />
      {ROCKS.map((make, i) => <Model key={i} make={make} />)}
      <Barge trip={trip} />
      <Seals trip={trip} />
      <Wreck />
      <Lamp lit={found.includes('lighthouse')} />
      {building && <Building {...building} />}
      {others.map((other) => <Afloat key={other.vehicle.slug} {...other} />)}
    </>
  );
}

/** The fjord, with the vehicle that is out on it, seen from behind. */
export default function DrivingScene(props: Props) {
  const { vehicle, trip, onReady } = props;
  const language = useLanguage();
  const t = useWords(WORDS);
  const middle = (): Point => {
    const { hull } = trip.current;
    return [hull.x, 0, hull.z];
  };
  useEffect(() => {
    // So that a test can put it somewhere. Not on the site.
    if (import.meta.env.MODE === 'demo') Object.assign(window, { trip });
  }, [trip]);
  return (
    <Stage label={t.scene(vehicle.title[language])} shadowReach={44} shadowsFollow={middle} onReady={onReady}>
      <Fjord {...props} />
    </Stage>
  );
}
