import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Box3, Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferAttribute, Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PassingBy, Porpoises } from '../driving/AfloatScene';
import { yard } from '../driving/models';
import { useLanguage, useWords } from '../language/useLanguage';
import { Crane, CRANE_AT, FitCamera, Harbour, launchPose, Model, moored, Quarter, Shade, slipHeight, slipTilt, Stage, StillShadows } from '../three';
import type { Point, Pose } from '../three';
import { aimCrane } from '../three/harbour/Crane';
import { UNMIRRORED } from '../three/layers';
import { once } from '../three/once';
import { tone, useReducedMotion } from '../ui';
import type { VehicleModel } from '../vehicles/contract';
import type { Paint } from '../vehicles/paints';
import type { VehicleEntry } from '../vehicles/registry';
import { builtAt, buildRigging, riggingOf } from '../vehicles/rigging';
import { InPose, useVehicle, VehicleBody, WithVehicles } from '../vehicles/VehicleScene';
import { wagonFittings } from '../vehicles/wagon';
import { WORDS } from './words';

const LAUNCH_SECONDS = 15;

/** The containers and sheds further in. The quay hides them from the sea, and their shadows are too far away to be drawn. */
const stacks = once(yard);

/** From the directions of the vehicle to those of the scene. */
const turnedOn = (model: VehicleModel): Quaternion =>
  new Quaternion().setFromEuler(new Euler(-builtAt(model).tilt, 0, 0, 'YXZ')).multiply(new Quaternion().setFromEuler(new Euler(0, -Math.PI / 2, 0)));
const toWorld = (model: VehicleModel, point: Vector3): Vector3 =>
  point.clone().applyMatrix4(new Matrix4().compose(new Vector3(...builtAt(model).position), turnedOn(model), new Vector3(1, 1, 1)));
const asPoint = ({ x, y, z }: Vector3): Point => [x, y, z];

const boxOf = (model: VehicleModel, id: string): Box3 => {
  const geometry = model.parts[id]!.make();
  const box = new Box3().setFromBufferAttribute(geometry.getAttribute('position') as BufferAttribute);
  geometry.dispose();
  return box;
};

/** How high the hook is while the player pays, so that both the part and the vehicle are seen. */
const hang = (high: number): number => Math.min(15.5, 8 + high * 0.7);
/** So much is above the eye of the hook: the block, and a little wire. */
const BLOCK = 1.5;

/** A part, with the slings that hold it, and where the hook has to go. */
function rig(model: VehicleModel, id: string, mounted: readonly string[]) {
  const part = model.parts[id]!;
  const { make, slides = false } = part;
  const rigging = riggingOf(part, part.beam ? mounted.map((other) => boxOf(model, other)) : []);
  const eye = new Vector3(...rigging.eye);
  const path = part.path ?? [[0, MathUtils.clamp(hang(model.size[1]) - eye.y, 2.5, 9), 0] as Point];
  const legs = [...path, ...(slides ? [] : [[0, 0, 0] as Point])];
  return {
    hung: () => mergeGeometries([make(), buildRigging(rigging)]),
    make,
    stops: legs.map((offset) => {
      const { x, y, z } = toWorld(model, eye.clone().add(new Vector3(...offset)));
      // No higher than the crane can lift.
      const highest = CRANE_AT[1] + aimCrane(x - CRANE_AT[0], z - CRANE_AT[2]).tip - BLOCK;
      return [x, Math.min(y, highest), z] as Point;
    }),
    /** Where it lets go, for a part that slides the last bit by itself. */
    slideFrom: slides ? path.at(-1)! : null,
    /** The part measured from the hook, in the directions of the scene. */
    turned: turnedOn(model),
    below: asPoint(eye.clone().negate().applyQuaternion(turnedOn(model))),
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

function Lifting({ model, part, mounted, mounting, away, onMounted }: { model: VehicleModel; part: string | null; mounted: readonly string[]; mounting: boolean; away: boolean; onMounted: () => void }) {
  const before = mounted.join(' ');
  const load = useMemo(() => (part ? rig(model, part, before.split(' ').filter(Boolean)) : null), [model, part, before]);
  const [stop, setStop] = useState(0);
  const [released, setReleased] = useState(false);
  const goal: Point = load ? load.stops[released ? 0 : Math.min(stop, load.stops.length - 1)]! : away ? [15, 16, -21] : [0, 16, -4];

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
      <Crane near at={CRANE_AT} hook={goal} speed={mounting ? 2.5 : 4.5} onArrive={arrive}>
        {load && !released && (
          <group position={[...load.below]} quaternion={load.turned}>
            <Model make={load.hung} />
          </group>
        )}
      </Crane>
      {load && released && (
        <InPose {...builtAt(model)}>
          <Slide from={load.slideFrom!} onDone={onMounted}><Model make={load.make} /></Slide>
        </InPose>
      )}
    </>
  );
}

/** Moves the vehicle down the slip and out to its berth, or the way it goes by itself. */
function Launching({ model, parts, berth, onAfloat }: { model: VehicleModel; parts: readonly string[]; berth: number; onAfloat: () => void }) {
  const place = useRef<Group>(null);
  const time = useRef(0);
  const now = useCallback(() => time.current, []);
  const where = useCallback(() => (place.current ? asPoint(place.current.position) : builtAt(model).position), [model]);
  const cut = useReducedMotion();
  useEffect(() => {
    if (!cut) model.launch?.sound?.forEach(tone);
  }, [cut, model]);
  const invalidate = useThree((state) => state.invalidate);
  useFrame((_, delta) => {
    if (time.current >= 1) return;
    time.current = cut ? 1 : Math.min(1, time.current + Math.min(delta, 0.1) / (model.launch?.seconds ?? LAUNCH_SECONDS));
    const { position, heading, tilt, roll = 0 } = model.launch?.pose(time.current, moored(berth, model.waterline)) ?? launchPose(time.current, berth, model.waterline);
    const rocking = model.launch ? 0 : Math.max(0, time.current - 0.4) * (1 - time.current) * Math.sin(time.current * 60) * 0.12;
    place.current!.position.set(...position);
    place.current!.rotation.set(-tilt + rocking, (heading * Math.PI) / 180, roll + rocking * 0.6, 'YXZ');
    invalidate();
    if (time.current >= 1) onAfloat();
  });
  return (
    <>
      {model.launch && <FitCamera center={builtAt(model).position} {...model.launch.view} follow={where} />}
      <group ref={place} position={[...builtAt(model).position]} rotation={[-builtAt(model).tilt, 0, 0, 'YXZ']}>
        <group rotation={[0, -Math.PI / 2, 0]}><VehicleBody model={model} parts={parts} time={now} /></group>
      </group>
    </>
  );
}

/** After `mounting` the picture stays at the part in its place, until the player goes on. */
export type Step = 'choose' | 'mounting' | 'mounted' | 'launching' | 'afloat';

interface Props {
  vehicle: VehicleEntry;
  mounted: readonly string[];
  /** When it is painted over. */
  paint?: Paint;
  /** The part in the crane. */
  part: string | null;
  /** The part that is being mounted, or just was. */
  latest: string | null;
  step: Step;
  berth: number;
  onMounted: () => void;
  onAfloat: () => void;
  onReady?: (ready: boolean) => void;
}

function View({ model, chosen, mounted, latest: part, step, berth }: { model: VehicleModel; chosen: string | null; mounted: readonly string[]; latest: string | null; step: Step; berth: number }) {
  const upright = useThree((state) => state.size.width < state.size.height * 0.9);
  const view = part ? model.parts[part]!.view : undefined;
  const middle = useMemo(() => (part ? asPoint(toWorld(model, boxOf(model, part).getCenter(new Vector3()))) : null), [model, part]);
  const [long, high, wide] = model.size;
  const before = mounted.join(' ');
  /** The picture goes up to the hook when something hangs in it. */
  const top = useMemo(() => Math.max(high * 1.12 + 1.5, chosen ? rig(model, chosen, before.split(' ').filter(Boolean)).stops[0]![1] + 0.8 : 0), [model, chosen, before, high]);
  if ((step === 'mounting' || step === 'mounted') && view && middle) {
    const size = view.size ?? 9;
    return <FitCamera size={[size, size * 0.7, size]} center={middle} around={view.around - 90} above={view.above} margin={1} />;
  }
  if (step === 'launching' && model.launch) return null;
  if (step === 'launching') {
    return upright
      ? <FitCamera size={[12, 8, 46]} center={[3, 7, -28]} around={-20} above={17} margin={0.95} />
      : <FitCamera size={[24, 8, 50]} center={[4, 4, -26]} around={-46} above={20} margin={0.85} />;
  }
  if (step === 'afloat') return <FitCamera size={[long, high, wide]} center={[moored(berth, 0).position[0], Math.max(high * 0.35, high / 2 - model.waterline), moored(berth, 0).position[2]]} around={-52} above={16} margin={1.1} orbit />;
  return upright
    ? <FitCamera size={[9, top, 10]} center={[0, top / 2, -3.6]} around={-37} above={9} margin={1} orbit />
    : <FitCamera size={[long * 0.7, top, long * 0.75]} center={[1, top / 2, -4]} around={-42} above={9} margin={1} orbit />;
}

function Yard({ vehicle, mounted, paint, part, latest, step, berth, onMounted, onAfloat }: Props) {
  const model = useVehicle(vehicle);
  const fittings = useCallback(() => wagonFittings(model.wagon), [model]);
  const pose: Pose = step === 'afloat' ? moored(berth, model.waterline) : builtAt(model);
  return (
    <>
      <View model={model} chosen={part} mounted={mounted} latest={latest} step={step} berth={berth} />
      <StillShadows version={`${mounted.length} ${part} ${step}`} moving={step === 'mounting' || step === 'launching'} />
      {step === 'launching'
        ? <Launching model={model} parts={mounted} berth={berth} onAfloat={onAfloat} />
        : <InPose {...pose}><VehicleBody model={model} parts={mounted} colour={paint?.colour} /></InPose>}
      {model.dock && (step === 'launching' || step === 'afloat') && <InPose {...moored(berth, model.waterline)}><Model make={model.dock} /></InPose>}
      <InPose {...builtAt(model)}>
        <Model make={model.cradle} />
        <Model make={fittings} layers={UNMIRRORED} castShadow={false} />
      </InPose>
      {step !== 'launching' && step !== 'afloat' && <Shade position={[0, slipHeight(-4) + 0.03, -4]} tilt={slipTilt} size={[9, 21]} />}
      <Lifting key={part} model={model} part={part} mounted={mounted} mounting={step === 'mounting'} away={step === 'launching' || step === 'afloat'} onMounted={onMounted} />
    </>
  );
}

/** The slip in the harbour, with the vehicle that is being built. */
export default function WorkshopScene(props: Props) {
  const calm = useReducedMotion();
  const { vehicle, mounted, paint, part, step } = props;
  const language = useLanguage();
  const t = useWords(WORDS);
  const { title, words, parts } = vehicle;
  const nameOf = (id: string): string => parts.find((entry) => entry.id === id)?.name[language] ?? id;
  const label = step === 'afloat'
    ? [words.launched[language], ...(paint ? [t.colour(paint.name[language])] : [])].join(' ')
    : [t.onSlip(title[language]), mounted.length > 0 ? t.mounted(mounted.map(nameOf)) : words.bare[language], ...(part ? [t.inCrane(nameOf(part))] : [])].join(' ');
  return (
    <Stage label={label} shadowReach={26} still={calm} onReady={props.onReady}>
      <WithVehicles vehicles={[vehicle]}>
        <Harbour near />
        <Quarter distant />
        <Model make={stacks} layers={UNMIRRORED} castShadow={false} />
        <PassingBy />
        <Porpoises />
        <Yard {...props} />
      </WithVehicles>
    </Stage>
  );
}
