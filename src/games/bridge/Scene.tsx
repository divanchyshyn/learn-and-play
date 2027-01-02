import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Group } from 'three';
import { CastConcrete, Crane, FitCamera, Hills, Model, Sign, Stage, Water } from '../../three';
import type { Point } from '../../three';
import { useReducedMotion } from '../../ui';
import { AXLES, axle, BACK, DEEP, dockEdges, dockGround, lorry, measure, sideBySide, signaller, slings, SLING, span, store, TOP, WHEEL, WIDE } from './models';
import { spanOf } from './rules';
import type { Bridge, Outcome } from './rules';

/** Seconds from the press until the bridge hangs in its place, and for the lorry to cross. */
export const LAYS = 1.7;
const CROSSES = 3;
/** The longest opening in the picture. Longer ones are drawn at a smaller scale. */
const LONGEST = 24;
const PARKED = 13;
/** Above the picture. */
const OUTSIDE = 17;
/** The opening of a bridge that is about weight, not length. */
const CARRY_GAP = 9;

const AROUND = -24;
const TURN = (AROUND * Math.PI) / 180;

/** What is seen of a bridge, in metres. */
export interface View {
  /** Beams that lie in their place, from the near edge. */
  standing: readonly number[];
  /** What the crane holds, joined end to end. */
  lifted: readonly number[];
  /** `low`: in its place, or as far as it goes. `high`: above it. `up`: the empty hook goes up after the next one. */
  hook: 'low' | 'high' | 'up';
  /** Beams side by side, where they carry. */
  carrying: number;
  /** What has been cut off. It lies on the quay. */
  off: number;
}

interface Props {
  bridge: Bridge;
  view: View;
  /** What is seen when the bridge lies there. Null before that. */
  outcome: Outcome | null;
  /** What is put together, where there is no 3D. */
  sum: string;
  label: string;
}

/** The size of the opening in the picture, and how many units a metre is. */
function measures(bridge: Bridge) {
  if (bridge.kind === 'carry') return { gap: CARRY_GAP, metre: 1 };
  const metre = Math.min(1, LONGEST / bridge.gap, bridge.kind === 'cut' ? 34 / bridge.beam : 1);
  return { gap: bridge.gap * metre, metre };
}

const total = (numbers: readonly number[]): number => numbers.reduce((sum, n) => sum + n, 0);

function Dock({ gap }: { gap: number }) {
  const ground = useMemo(() => dockGround(gap), [gap]);
  useEffect(() => () => ground.dispose(), [ground]);
  const edges = useCallback(() => dockEdges(gap), [gap]);
  return (
    <>
      <mesh geometry={ground} castShadow receiveShadow><CastConcrete /></mesh>
      <Model make={edges} />
    </>
  );
}

function Lorry({ crossing, gap, text }: { crossing: boolean; gap: number; text: string | null }) {
  const place = useRef<Group>(null);
  const wheels = useRef<Group>(null);
  const time = useRef(0);
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const [start, end] = [-6, gap + 7];
  useEffect(() => {
    time.current = 0;
    invalidate();
  }, [crossing, invalidate]);
  useFrame((_, delta) => {
    if (crossing && time.current < 1) {
      time.current = calm ? 1 : Math.min(1, time.current + Math.min(delta, 0.1) / CROSSES);
      invalidate();
    }
    const t = crossing ? time.current : 0;
    const x = start + (end - start) * t * t * (3 - 2 * t);
    place.current!.position.x = x;
    for (const wheel of wheels.current!.children) wheel.rotation.z = -x / WHEEL;
  });
  return (
    <group ref={place} position={[start, TOP, 0]}>
      <Model make={lorry} />
      <group ref={wheels}>{AXLES.map((x) => <group key={x} position={[x, WHEEL, 0]}><Model make={axle} /></group>)}</group>
      {text && <Sign text={text} height={0.9} position={[-0.9, 3.1, 1.3]} rotation-y={TURN} />}
    </group>
  );
}

/** So high above its place a beam waits to be cut. */
const ABOVE = 2.5;
const MOST_SIGNS = 5;

/** Beams joined end to end, with their lengths on them. */
function Joined({ bridge, metres, metre }: { bridge: Bridge; metres: readonly number[]; metre: number }) {
  const lengths = useMemo(() => {
    // What is far too long goes on along the quay, but not for ever.
    let room = 60;
    return metres.map((n) => {
      const length = Math.min(n * metre, room);
      room -= length;
      return length;
    }).filter((length) => length > 0);
  }, [metres, metre]);
  const make = useCallback(() => span(lengths), [lengths]);
  // How long a beam is after it is cut is for the player to work out.
  const signed = metres.length <= MOST_SIGNS && (bridge.kind !== 'cut' || metres[0] === bridge.beam);
  return (
    <>
      <Model make={make} />
      {signed && lengths.map((length, i) => (
        <Sign key={i} text={`${metres[i]} m`} height={Math.min(0.8, Math.max(0.45, length * 0.4))} position={[total(lengths.slice(0, i)) + length / 2, -0.42, WIDE / 2 + 0.05]} />
      ))}
    </>
  );
}

const BEND = 0.5;

/** The bridge, and what the crane does with it. */
function Lifting({ bridge, view, outcome, gap, metre }: Omit<Props, 'label' | 'sum'> & { gap: number; metre: number }) {
  const { standing, lifted, hook: where, carrying } = view;
  const carry = bridge.kind === 'carry';
  const fits = carry ? bridge.weight / bridge.each : 0;
  const from = total(standing) * metre;
  const long = carry ? (carrying > 0 && where !== 'up' ? CARRY_GAP : 0) : Math.min(60, total(lifted) * metre);
  // The crane lets go of a bridge that is right, and of beams that lie side by side: they bend, or stick out.
  const free = outcome === 'right' || (carry && (outcome !== null || where === 'up'));
  const bend = outcome === 'few' ? BEND : 0;
  const makeCarrying = useCallback(() => sideBySide(carrying, CARRY_GAP, { fits, bend, deck: where !== 'up' }), [carrying, fits, bend, where]);
  const makeSlings = useCallback(() => slings(Math.min(long, 40)), [long]);

  // Too long: the end lies on top of the quay on the other side.
  const over = !carry && where === 'low' && from + long > gap + 0.01;
  const tilt = over ? Math.atan2(DEEP, gap - from) : 0;
  // The eye of the hook, seen from the near end of the bridge.
  const middle = Math.min(long, 40) / 2;
  const [ex, ey] = [middle * Math.cos(tilt) - SLING * Math.sin(tilt), middle * Math.sin(tilt) + SLING * Math.cos(tilt)];
  const holds = long > 0 && !free;
  const hook: Point = holds ? [from + ex, TOP + ey + (where === 'high' ? ABOVE : 0), 0] : [Math.max(2, Math.min(gap - 2, gap / 2)), PARKED, BACK + 2];
  const up: Point = [Math.min(gap - 1, from + 2), OUTSIDE, 0];

  const all = useMemo(() => (free ? [...standing, ...lifted] : standing), [free, standing, lifted]);
  const load = carry ? <Model make={makeCarrying} /> : <Joined bridge={bridge} metres={lifted} metre={metre} />;
  return (
    <>
      <Crane near at={[gap / 2, TOP, BACK - 4.4]} hook={where === 'up' && !carry ? up : hook} speed={view.standing.length > 0 && !outcome ? 11 : 6.5}>
        {holds && (
          <group position={[-ex, -ey, 0]} rotation-z={tilt}>
            {load}
            <Model make={makeSlings} castShadow={false} />
          </group>
        )}
      </Crane>
      {all.length > 0 && <group position={[0, TOP, 0]}><Joined bridge={bridge} metres={all} metre={metre} /></group>}
      {carry && free && carrying > 0 && <group position={[0, TOP, 0]}>{load}</group>}
    </>
  );
}

/** Beams of each length, on timber on the near quay. */
function Store({ bridge, metre }: { bridge: Bridge; metre: number }) {
  const { lengths, places, texts } = useMemo(() => {
    const all = bridge.kind === 'carry' ? [CARRY_GAP, CARRY_GAP, CARRY_GAP] : bridge.kind === 'cut' ? [] : [...bridge.stock];
    const order = all.map((_, i) => i).sort((a, b) => all[b]! - all[a]!);
    return {
      lengths: order.map((i) => Math.min(40, all[i]! * (bridge.kind === 'carry' ? 1 : metre))),
      // Two on each row, the shorter one on top.
      places: order.map((_, k): Point => [-1.6, TOP + (k % 2) * 0.78, -4.6 - Math.floor(k / 2) * 1.7]),
      texts: order.map((i) => (bridge.kind === 'carry' ? null : `${all[i]} m`)),
    };
  }, [bridge, metre]);
  const make = useCallback(() => store(lengths, places), [lengths, places]);
  if (lengths.length === 0) return null;
  return (
    <>
      <Model make={make} />
      {places.map(([x, y, z], k) => texts[k] && k < 2 && (
        <Sign key={k} text={texts[k]} height={0.55} position={[x - lengths[k]! / 2, y + 0.42, z + 0.27]} />
      ))}
    </>
  );
}

/** What was cut off, on the quay on the other side. */
function Offcut({ long, gap }: { long: number; gap: number }) {
  const make = useCallback(() => store([long], [[0, 0, 0]]), [long]);
  return <Model make={make} position={[gap + 0.8 + long, TOP, 3]} />;
}

/** A distance, with a number only where the task gives it. */
function Measure({ from, to, y, z, text = null, size }: { from: number; to: number; y: number; z: number; text?: string | null; size: number }) {
  const make = useCallback(() => measure(Math.max(0.05, to - from)), [from, to]);
  return (
    <group position={[from, y, z]}>
      <Model make={make} />
      {text && <Sign text={text} height={size} position={[(to - from) / 2, 0, 0.08]} />}
    </group>
  );
}

function World({ bridge, view, outcome }: Props) {
  const { gap, metre } = measures(bridge);
  const small = useThree((state) => state.size.width < 500);
  const missed = bridge.kind !== 'carry' && (outcome === 'short' || outcome === 'long');
  const end = missed ? Math.min(gap + 14, (total(view.standing) + total(view.lifted)) * metre) : gap;
  const size = (small ? 1.25 : 0.95) * Math.max(1, (gap + 6) / 20);
  const crossed = outcome === 'right';
  const near = Math.min(gap, end);
  const far = Math.max(gap, end);
  // A beam that waits to be cut is longer than the opening, and all of it is to be seen.
  const more = bridge.kind === 'cut' ? Math.max(0, (bridge.beam - bridge.gap) * metre - 3) : 0;
  const high = bridge.kind === 'cut' ? 1.6 : 0;
  return (
    <>
      {missed
        ? <FitCamera size={[far - near + 9, 5, 5]} center={[(near + far) / 2, TOP + 0.6, 0]} around={AROUND} above={17} margin={1} />
        // The lorry waits to the left. When the bridge fits, the picture goes over with it.
        : <FitCamera size={[gap + 14 + more, 6.4 + high, 7]} center={[(gap + more) / 2 + (crossed ? 2.8 : -2.8), TOP + 0.9 + high / 2, -0.5]} around={AROUND} above={19} margin={small ? 1.03 : 0.94} />}
      <Water />
      <Hills />
      <Dock gap={gap} />
      <Store bridge={bridge} metre={metre} />
      <Model make={signaller} position={[gap + 1.6, TOP, -3.3]} rotation-y={-0.65} />
      <Lorry key={gap} crossing={crossed} gap={gap} text={bridge.kind === 'carry' ? `${bridge.weight} t` : null} />
      <Lifting bridge={bridge} view={view} outcome={outcome} gap={gap} metre={metre} />
      {view.off > 0 && <Offcut long={view.off * metre} gap={gap} />}
      {bridge.kind !== 'carry' && <Measure from={0} to={gap} y={0.55} z={3.2} text={`${bridge.gap} m`} size={size} />}
      {missed && <Measure from={near} to={far} y={TOP + (outcome === 'long' ? 1.5 : 0.35)} z={WIDE / 2 + 0.4} size={size} />}
    </>
  );
}

export function Scene(props: Props) {
  const calm = useReducedMotion();
  const { bridge, sum, label } = props;
  return (
    <Stage label={label} still={calm} shadowReach={26} fallback={<p>{sum || '…'} : {spanOf(bridge)} {bridge.kind === 'carry' ? 't' : 'm'}</p>}>
      <World {...props} />
    </Stage>
  );
}
