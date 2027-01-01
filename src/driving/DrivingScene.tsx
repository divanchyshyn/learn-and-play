import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { MathUtils } from 'three';
import type { Group } from 'three';
import { useLanguage, useWords } from '../language/useLanguage';
import { ChaseCamera, Crane, CRANE_AT, Harbour, Model, moored, Quarter, Stage, StillShadows, Wake } from '../three';
import type { Point } from '../three';
import { landAt } from '../three/harbour/land';
import { KNOLLS } from '../three/island/places';
import { builtAt } from '../three/shore/sites';
import { simplify } from '../three/simplify';
import { fuelIn, progress } from '../progress';
import { useReducedMotion } from '../ui';
import type { Drive, Helm, VehicleModel } from '../vehicles/contract';
import { Afloat, Building } from '../vehicles/HarbourScene';
import type { InBuild, InHarbour } from '../vehicles/inHarbour';
import { InPose, useVehicle, VehicleBody, WithVehicles } from '../vehicles/VehicleScene';
import { Moorings, Porpoises, Vessels } from './AfloatScene';
import { bedAt } from './bed';
import { along } from './floating';
import { cameraOver, cameraUnder } from './overland';
import { ROCKS, yard } from './models';
import { Balloon, Barge, Eagle, Lamp, Seals, Wreck } from './PlacesScene';
import { advance } from './trip';
import type { Trip } from './trip';
import { CloudSea, Summit } from './HighScene';
import { Orbit } from './OrbitScene';
import { Geese } from './GeeseScene';
import { rockAt } from './ground';
import { cameraUp, wayUp } from './space';
import { Space } from './SpaceScene';
import { UnderWater } from './UnderScene';
import { WORDS } from './words';
import type { Place, Round } from './world';

/** The lowest a camera gets by the wooded hill of the island: it rises before it is there, and looks down over the trees. */
function overHill(x: number, z: number): number {
  const near = Math.max(...KNOLLS.map((one) => 1 - Math.hypot(x - one.x, z - one.z) / (one.radius + 14)));
  return near <= 0 ? -Infinity : MathUtils.smoothstep(near, 0, 0.45) * 25;
}

/** Metres above the sea and the rocks that the camera stays, when it looks up at what flies. Higher than a quay. */
const LOW = 3;

/** The camera is never close, so corners nearer each other than this can be one. */
const GRID = 0.05;
/** And for what is only passed by. */
const FAR = 0.11;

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
  /** It comes into space, or leaves it. */
  onSpace: (isThere: boolean) => void;
  /** It touched something, this hard. */
  onBump: (speed: number) => void;
  /** The engine works this hard from now on, from 0 to 1. Null when it is off. */
  onPower: (power: number | null) => void;
  /** The ferry has to wait for it. */
  onWarned: () => void;
  onReady?: (ready: boolean) => void;
}

/** Used fuel is written down when it is this much, about once a second. */
const SAVED_ML = 100;

/** Seconds between two warnings from the ferry. */
const HORN_REST = 12;

function Sailing({ vehicle, model, drive, trip, helm, there, parts, colour, onBurn, onPlace, onSpace, onBump, onWarned, onPower }: Pick<Props, 'vehicle' | 'trip' | 'helm' | 'there' | 'parts' | 'colour' | 'onBurn' | 'onPlace' | 'onSpace' | 'onBump' | 'onWarned' | 'onPower'> & { model: VehicleModel; drive: Drive }) {
  const calm = useReducedMotion();
  const place = useRef<Group>(null);
  const heard = useRef<number | null>(null);
  const warned = useRef(-Infinity);
  const floats = useRef(false);
  useFrame((_, delta) => {
    const now = trip.current;
    now.calm = calm;
    const fuel = fuelIn(progress.store.getState().vehicles[vehicle.slug]);
    const { bump, place: here } = advance(now, drive, helm.current, there, Math.min(delta, 0.1), fuel);
    if (bump > 0.5) onBump(bump);
    if (here) onPlace(here);
    if ((here === 'space') !== floats.current) {
      floats.current = here === 'space';
      onSpace(floats.current);
    }
    // It sounds its horn once, and not again before it has gone on for a while.
    if (now.traffic[0]!.held) {
      if (now.time - warned.current > HORN_REST) onWarned();
      warned.current = now.time;
    }
    const power = now.power === null ? null : Math.round(now.power * 10) / 10;
    if (power !== heard.current) {
      heard.current = power;
      onPower(power);
    }
    const whole = Math.floor(now.burnt);
    if (whole >= Math.min(SAVED_ML, fuel) && whole > 0) {
      now.burnt -= whole;
      onBurn(whole);
    }
    const { position, heading, tilt, roll = 0 } = drive.pose(now.hull, now.time, calm, now.level);
    place.current!.position.set(...position);
    place.current!.rotation.set(-tilt, (heading * Math.PI) / 180, roll, 'YXZ');
  }, -1);
  return (
    <group ref={place}>
      <group rotation={[0, -Math.PI / 2, 0]}><VehicleBody model={model} parts={parts} colour={colour} grid={GRID} trip={() => trip.current} /></group>
    </group>
  );
}

function Fjord({ trip, others, building, found, towed, berth, ...sailing }: Props) {
  const model = useVehicle(sailing.vehicle);
  const calm = useReducedMotion();
  const drive = model.drive!;
  const space = drive.flies?.space;
  const dives = drive.flies?.keel !== undefined;
  const flies = drive.flies !== undefined && !dives;
  const dock = useMemo(() => () => simplify(model.dock!(), FAR), [model]);
  const followed = () => {
    const { hull, level } = trip.current;
    const moves = Math.abs(along(hull)) > 0.6;
    // Behind it there may be a mountain.
    if (drive.flies?.over) return { ...(space === undefined ? {} : cameraUp(wayUp(level.y, space))), x: hull.x, y: level.y, z: hull.z, heading: hull.heading, moves, under: true, leastAt: (x: number, z: number) => Math.max(landAt(x, z) + 5, builtAt(x, z) + 5, rockAt(x, z) + LOW) };
    const most = cameraUnder(hull.x, hull.z, level.y);
    const leastAt = (x: number, z: number) => Math.max(overHill(x, z), cameraOver(x, z));
    if (!dives) return { x: hull.x, y: level.y, z: hull.z, heading: hull.heading, moves, most, leastAt: flies ? (x: number, z: number) => Math.max(leastAt(x, z), rockAt(x, z) + LOW) : leastAt, under: flies };
    // The camera follows it down before all of it is under water, so that it never disappears.
    return { x: hull.x, y: level.y, z: hull.z, heading: hull.heading, moves, most: Math.min(most, MathUtils.lerp(20, -0.8, MathUtils.smoothstep(-level.y, 0.4, 3))), leastAt: (x: number, z: number) => Math.max(level.y > -0.4 ? leastAt(x, z) : overHill(x, z), bedAt(x, z) + 1.4) };
  };
  const dry = useRef<Group>(null);
  const { wake, view } = drive;
  const stern = () => {
    const { hull, level } = trip.current;
    const back = wake!.stern;
    return { x: hull.x + Math.sin(hull.heading) * back, z: hull.z + Math.cos(hull.heading) * back, y: level.water, heading: hull.heading, speed: Math.abs(level.y - (level.water ?? 0)) > 0.4 ? 0 : along(hull) / drive.topSpeed };
  };
  return (
    <>
      <Sailing {...sailing} model={model} drive={drive} trip={trip} />
      <ChaseCamera key={`camera ${towed}`} follow={followed} {...view} stiff={calm} />
      {wake && <Wake key={`wake ${towed}`} follow={stern} wide={wake.wide} />}
      <StillShadows moving every={2} />
      <group ref={dry}>
        <Harbour />
        <Crane at={CRANE_AT} hook={[3, 15, -9]} />
        <Model make={yard} />
        <Quarter />
        <Balloon trip={trip} />
      </group>
      {ROCKS.map((make, i) => <Model key={i} make={make} />)}
      <Barge trip={trip} />
      <Seals trip={trip} />
      <Wreck />
      <Vessels traffic={() => trip.current.traffic} wakes />
      <Moorings lit={found.includes('cabin')} />
      <Porpoises />
      {sailing.vehicle.drives!.places.includes('nest') && <Eagle trip={trip} />}
      {flies && <Geese trip={trip} />}
      {flies && <Summit />}
      {flies && <CloudSea />}
      {space !== undefined && <Space space={space} />}
      {space !== undefined && <Orbit trip={trip} space={space} />}
      {dives && <UnderWater trip={trip} dry={dry} />}
      {model.dock && <InPose {...moored(berth, model.waterline)}><Model make={dock} /></InPose>}
      <Lamp lit={found.includes('lighthouse')} />
      {building && <Building {...building} />}
      {others.map((other) => <Afloat key={other.vehicle.slug} {...other} />)}
    </>
  );
}

/** The fjord, with the vehicle that is out on it, seen from behind. */
export default function DrivingScene(props: Props) {
  const { vehicle, others, building, trip, onReady } = props;
  const language = useLanguage();
  const t = useWords(WORDS);
  const middle = (): Point => {
    const { hull, level } = trip.current;
    return [hull.x, level.y, hull.z];
  };
  useEffect(() => {
    // So that a test can put it somewhere. Not on the site.
    if (import.meta.env.MODE === 'demo') Object.assign(window, { trip });
  }, [trip]);
  return (
    <Stage label={t.scene(vehicle.title[language])} shadowReach={44} shadowsFollow={middle} onReady={onReady}>
      <WithVehicles vehicles={[vehicle, ...others.map((other) => other.vehicle), ...(building ? [building.vehicle] : [])]}>
        <Fjord {...props} />
      </WithVehicles>
    </Stage>
  );
}
