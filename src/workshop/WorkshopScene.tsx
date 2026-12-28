import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Crane, CRANE_AT, finish, FitCamera, Harbour, launchPose, Model, moored, onSlip, Shade, slipHeight, slipTilt, Solid, Stage, StillShadows } from '../three';
import type { Point, Pose } from '../three';
import { rod } from '../three/shapes';
import { useReducedMotion } from '../ui';
import type { VehicleModel } from '../vehicles/contract';
import type { VehicleEntry } from '../vehicles/registry';
import { InPose, useVehicle, VehicleBody } from '../vehicles/VehicleScene';

/** From the hook down to what hangs in it. */
const SLING = 1.8;
const LAUNCH_SECONDS = 15;

const turned = new Quaternion().setFromEuler(new Euler(-onSlip.tilt, 0, 0, 'YXZ')).multiply(new Quaternion().setFromEuler(new Euler(0, -Math.PI / 2, 0)));
const slip = new Matrix4().compose(new Vector3(...onSlip.position), turned, new Vector3(1, 1, 1));
const toWorld = (point: Vector3): Vector3 => point.clone().applyMatrix4(slip);
const asPoint = ({ x, y, z }: Vector3): Point => [x, y, z];

/** A part, with the slings that hold it, and where the hook has to go. */
function rig(model: VehicleModel, id: string) {
  const { make, path = [[0, 9, 0]], slides = false } = model.parts[id]!;
  const geometry = make();
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const middle = min.clone().add(max).multiplyScalar(0.5);
  const top = new Vector3(middle.x, max.y, middle.z);
  const up = new Vector3(0, SLING, 0).applyQuaternion(turned.clone().invert());
  const eye = top.clone().add(up);
  const slings = () => {
    const solid = new Solid();
    for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) {
      solid.add(rod(asPoint(eye), [middle.x + (x - middle.x) * 0.7, max.y - 0.05, middle.z + (z - middle.z) * 0.7], 0.02, 5), finish.steel);
    }
    return solid.build();
  };
  const legs = [...path, ...(slides ? [] : [[0, 0, 0] as Point])];
  return {
    middle,
    hung: () => mergeGeometries([make(), slings()]),
    make,
    stops: legs.map((offset) => asPoint(toWorld(eye.clone().add(new Vector3(...offset))))),
    /** Where it lets go, for a part that slides the last bit by itself. */
    slideFrom: slides ? path.at(-1)! : null,
    /** The part measured from the hook, in the directions of the scene. */
    below: asPoint(eye.clone().negate().applyQuaternion(turned)),
  };
}

/** Slides a part in under the hull. */
function Slide({ from, onDone, children }: { from: Point; onDone: () => void; children: ReactNode }) {
  const group = useRef<Group>(null);
  const time = useRef(0);
  const cut = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  useFrame((_, delta) => {
    if (time.current >= 1) return;
    time.current = cut ? 1 : Math.min(1, time.current + Math.min(delta, 0.1) / 1.8);
    const left = 1 - time.current * time.current * (3 - 2 * time.current);
    group.current!.position.set(from[0] * left, from[1] * left, from[2] * left);
    invalidate();
    if (time.current >= 1) onDone();
  });
  return <group ref={group} position={[...from]}>{children}</group>;
}

function Lifting({ model, part, mounting, onMounted }: { model: VehicleModel; part: string | null; mounting: boolean; onMounted: () => void }) {
  const load = useMemo(() => (part ? rig(model, part) : null), [model, part]);
  const [stop, setStop] = useState(0);
  const [released, setReleased] = useState(false);
  const goal: Point = load ? load.stops[released ? 0 : Math.min(stop, load.stops.length - 1)]! : [0, 16, -4];

  const arrive = () => {
    if (!load || !mounting || released) return;
    if (stop < load.stops.length - 1) setStop(stop + 1);
    else if (load.slideFrom) setReleased(true);
    else onMounted();
  };
  // It may hang there already when it is paid for.
  const [started, setStarted] = useState(false);
  if (mounting && !started) {
    setStarted(true);
    if (load && load.stops.length > 1) setStop(1);
  }

  return (
    <>
      <Crane at={CRANE_AT} hook={goal} speed={4.5} onArrive={arrive}>
        {load && !released && (
          <group position={[...load.below]} quaternion={turned}>
            <Model make={load.hung} />
          </group>
        )}
      </Crane>
      {load && released && (
        <InPose {...onSlip}>
          <Slide from={load.slideFrom!} onDone={onMounted}><Model make={load.make} /></Slide>
        </InPose>
      )}
    </>
  );
}

/** Moves the vehicle down the slip and out to its berth. */
function Launching({ model, berth, onAfloat, children }: { model: VehicleModel; berth: number; onAfloat: () => void; children: ReactNode }) {
  const place = useRef<Group>(null);
  const time = useRef(0);
  const cut = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  useFrame((_, delta) => {
    if (time.current >= 1) return;
    time.current = cut ? 1 : Math.min(1, time.current + Math.min(delta, 0.1) / LAUNCH_SECONDS);
    const { position, heading, tilt } = launchPose(time.current, berth, model.waterline);
    const rocking = Math.max(0, time.current - 0.4) * (1 - time.current) * Math.sin(time.current * 60) * 0.12;
    place.current!.position.set(...position);
    place.current!.rotation.set(-tilt + rocking, (heading * Math.PI) / 180, rocking * 0.6, 'YXZ');
    invalidate();
    if (time.current >= 1) onAfloat();
  });
  return (
    <group ref={place} position={[...onSlip.position]} rotation={[-onSlip.tilt, 0, 0, 'YXZ']}>
      <group rotation={[0, -Math.PI / 2, 0]}>{children}</group>
    </group>
  );
}

/** After `mounting` the picture stays at the part in its place, until the player goes on. */
export type Step = 'choose' | 'mounting' | 'mounted' | 'launching' | 'afloat';

interface Props {
  vehicle: VehicleEntry;
  mounted: readonly string[];
  /** The part in the crane. */
  part: string | null;
  /** The part that is being mounted, or just was. */
  latest: string | null;
  step: Step;
  berth: number;
  onMounted: () => void;
  onAfloat: () => void;
}

function View({ model, latest: part, step, berth }: { model: VehicleModel; latest: string | null; step: Step; berth: number }) {
  const upright = useThree((state) => state.size.width < state.size.height * 0.9);
  const view = part ? model.parts[part]!.view : undefined;
  const middle = useMemo(() => (part ? asPoint(toWorld(rig(model, part).middle)) : null), [model, part]);
  const [long, high, wide] = model.size;
  if ((step === 'mounting' || step === 'mounted') && view && middle) {
    const size = view.size ?? 9;
    return <FitCamera size={[size, size * 0.7, size]} center={middle} around={view.around - 90} above={view.above} margin={1} />;
  }
  if (step === 'launching') {
    return upright
      ? <FitCamera size={[12, 8, 46]} center={[3, 7, -28]} around={-20} above={17} margin={0.95} />
      : <FitCamera size={[24, 8, 50]} center={[4, 4, -26]} around={-46} above={20} margin={0.85} />;
  }
  if (step === 'afloat') return <FitCamera size={[long, high, wide]} center={[moored(berth, 0).position[0], high * 0.35, moored(berth, 0).position[2]]} around={-52} above={16} margin={1.1} orbit />;
  return upright
    ? <FitCamera size={[9, high + 3, 10]} center={[0, high * 0.62, -3.6]} around={-37} above={9} margin={1} orbit />
    : <FitCamera size={[long * 0.7, high + 3, long * 0.75]} center={[1, high * 0.58, -4]} around={-42} above={9} margin={1} orbit />;
}

function Yard({ vehicle, mounted, part, latest, step, berth, onMounted, onAfloat }: Props) {
  const model = useVehicle(vehicle);
  const body = <VehicleBody model={model} parts={mounted} />;
  const pose: Pose = step === 'afloat' ? moored(berth, model.waterline) : onSlip;
  return (
    <>
      <View model={model} latest={latest} step={step} berth={berth} />
      <StillShadows version={`${mounted.length} ${part} ${step}`} moving={step === 'mounting' || step === 'launching'} />
      {step === 'launching'
        ? <Launching model={model} berth={berth} onAfloat={onAfloat}>{body}</Launching>
        : <InPose {...pose}>{body}</InPose>}
      <InPose {...onSlip}><Model make={model.cradle} /></InPose>
      {step !== 'launching' && step !== 'afloat' && <Shade position={[0, slipHeight(-4) + 0.03, -4]} tilt={slipTilt} size={[9, 21]} />}
      <Lifting key={part} model={model} part={part} mounting={step === 'mounting'} onMounted={onMounted} />
    </>
  );
}

/** The slip in the harbour, with the vehicle that is being built. */
export default function WorkshopScene(props: Props) {
  const calm = useReducedMotion();
  const { vehicle, mounted, part, step } = props;
  const nameOf = useCallback((id: string) => vehicle.parts.find((entry) => entry.id === id)?.name ?? id, [vehicle]);
  const label = step === 'afloat'
    ? `${vehicle.title} flyter i havna`
    : `${vehicle.title} på slippen. ${mounted.length > 0 ? `Montert: ${mounted.map(nameOf).join(', ')}.` : 'Bare skroget.'}${part ? ` I krana: ${nameOf(part)}.` : ''}`;
  return (
    <Stage label={label} shadowReach={26} still={calm}>
      <Harbour />
      <Yard {...props} />
    </Stage>
  );
}
