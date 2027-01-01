import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Group } from 'three';
import { CastConcrete, Crane, FitCamera, Hills, Model, paint, Sign, Stage, Water } from '../../three';
import type { Point } from '../../three';
import { useReducedMotion } from '../../ui';
import { AXLES, axle, BACK, DEEP, dockEdges, dockGround, lorry, measure, sideBySide, signaller, slings, SLING, span, store, TOP, WHEEL, WIDE } from './models';
import { chosenBeams } from './rules';
import type { Bridge, Choice, Outcome } from './rules';

/** Seconds from the press until the bridge hangs in its place, and for the lorry to cross. */
export const LAYS = 1.7;
const CROSSES = 3;
/** The longest opening in the picture. Longer ones are drawn at a smaller scale. */
const LONGEST = 24;
const PARKED = 13;
/** The opening of a bridge that is about weight, not length. */
const CARRY_GAP = 9;

const AROUND = -24;
const TURN = (AROUND * Math.PI) / 180;

export interface Laid extends Outcome {
  choice: Choice;
  /** The number of the try. */
  id: number;
}

interface Props {
  bridge: Bridge;
  laid: Laid | null;
  /** The bridge has reached its place. */
  arrived: boolean;
  label: string;
}

/** The size of the opening in the picture, and how many units a metre is. */
function measures(bridge: Bridge) {
  if (bridge.kind === 'carry') return { gap: CARRY_GAP, metre: 1 };
  const metre = Math.min(1, LONGEST / bridge.gap);
  return { gap: bridge.gap * metre, metre };
}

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

/** The bridge in the crane: `lengths` in the picture, joined end to end from `from`. */
function Lifting({ bridge, laid, arrived, gap, metre }: Omit<Props, 'label'> & { gap: number; metre: number }) {
  const choice = laid?.choice ?? null;
  const from = bridge.kind === 'carry' ? 0 : bridge.laid * metre;
  const lengths = useMemo(() => {
    if (!choice) return [];
    // What is far too long goes on along the quay, but not for ever.
    let room = 60;
    return bridge.kind === 'carry' ? [CARRY_GAP] : chosenBeams(bridge, choice).map((n) => {
      const length = Math.min(n * metre, room);
      room -= length;
      return length;
    }).filter((length) => length > 0);
  }, [bridge, choice, metre]);
  const long = lengths.reduce((total, n) => total + n, 0);
  const count = choice && 'count' in choice ? choice.count : 0;
  const make = useCallback(() => (bridge.kind === 'carry' ? sideBySide(count, long) : span(lengths)), [bridge, count, long, lengths]);
  const makeSlings = useCallback(() => slings(Math.min(long, 40)), [long]);

  // Too long: the end lies on top of the quay on the other side.
  const over = bridge.kind !== 'carry' && from + long > gap + 0.01;
  const tilt = over ? Math.atan2(DEEP, gap - from) : 0;
  const fits = laid !== null && laid.off === 0;
  const free = fits && arrived;

  // The eye of the hook, seen from the near end of the bridge.
  const middle = Math.min(long, 40) / 2;
  const [ex, ey] = [middle * Math.cos(tilt) - SLING * Math.sin(tilt), middle * Math.sin(tilt) + SLING * Math.cos(tilt)];
  const hook: Point = laid && !free ? [from + ex, TOP + ey, 0] : [Math.max(2, Math.min(gap - 2, gap / 2)), PARKED, BACK + 2];

  const signs = bridge.kind === 'mixed' && choice && 'beams' in choice
    ? lengths.map((length, i) => ({ x: lengths.slice(0, i).reduce((total, n) => total + n, 0) + length / 2, text: `${chosenBeams(bridge, choice)[i]} m`, length }))
    : [];
  const load = laid && long > 0 && (
    <>
      <Model make={make} />
      {signs.map(({ x, text, length }, i) => <Sign key={i} text={text} height={Math.min(0.8, Math.max(0.45, length * 0.4))} position={[x, -0.42, WIDE / 2 + 0.05]} />)}
    </>
  );
  return (
    <>
      <Crane near at={[gap / 2, TOP, BACK - 4.4]} hook={hook} speed={6.5}>
        {laid && !free && (
          <group position={[-ex, -ey, 0]} rotation-z={tilt}>
            {load}
            <Model make={makeSlings} castShadow={false} />
          </group>
        )}
      </Crane>
      {free && <group position={[from, TOP, 0]}>{load}</group>}
    </>
  );
}

/** Beams of each length, on timber on the near quay. */
function Store({ bridge, metre }: { bridge: Bridge; metre: number }) {
  const { lengths, places, texts } = useMemo(() => {
    const all = bridge.kind === 'carry' ? [CARRY_GAP, CARRY_GAP, CARRY_GAP] : [...bridge.stock];
    const order = all.map((_, i) => i).sort((a, b) => all[b]! - all[a]!);
    return {
      lengths: order.map((i) => all[i]! * (bridge.kind === 'carry' ? 1 : metre)),
      // Two on each row, the shorter one on top.
      places: order.map((_, k): Point => [-1.6, TOP + (k % 2) * 0.78, -4.6 - Math.floor(k / 2) * 1.7]),
      texts: order.map((i) => (bridge.kind === 'carry' ? null : `${all[i]} m`)),
    };
  }, [bridge, metre]);
  const make = useCallback(() => store(lengths, places), [lengths, places]);
  return (
    <>
      <Model make={make} />
      {places.map(([x, y, z], k) => texts[k] && k < 2 && (
        <Sign key={k} text={texts[k]} height={0.55} position={[x - lengths[k]! / 2, y + 0.42, z + 0.27]} />
      ))}
    </>
  );
}

function Measure({ from, to, y, z, text, size, strong = false }: { from: number; to: number; y: number; z: number; text: string; size: number; strong?: boolean }) {
  const make = useCallback(() => measure(Math.max(0.05, to - from)), [from, to]);
  return (
    <group position={[from, y, z]}>
      <Model make={make} />
      <Sign text={text} height={size} position={[(to - from) / 2, strong ? size * 0.9 : 0, 0.08]} rotation-y={strong ? TURN : 0} {...(strong && { colour: paint.black, background: paint.safetyYellow })} />
    </group>
  );
}

function World({ bridge, laid, arrived }: Props) {
  const { gap, metre } = measures(bridge);
  const small = useThree((state) => state.size.width < 500);
  const before = bridge.kind === 'mixed' ? bridge.laid : 0;
  const makeBefore = useCallback(() => span([before * metre]), [before, metre]);
  const missed = laid && arrived && laid.off !== 0 ? laid : null;
  const end = missed && bridge.kind !== 'carry' ? Math.min(gap + 14, missed.total * metre) : gap;
  const size = (small ? 1.25 : 0.95) * Math.max(1, (gap + 6) / 20);
  const crossed = arrived && laid?.off === 0;
  const near = Math.min(gap, end);
  const far = Math.max(gap, end);
  return (
    <>
      {missed && bridge.kind !== 'carry'
        ? <FitCamera size={[far - near + 9, 5, 5]} center={[(near + far) / 2, TOP + 0.6, 0]} around={AROUND} above={17} margin={1} />
        // The lorry waits to the left. When the bridge fits, the picture goes over with it.
        : <FitCamera size={[gap + 14, 6.4, 7]} center={[gap / 2 + (crossed ? 2.8 : -2.8), TOP + 0.9, -0.5]} around={AROUND} above={19} margin={small ? 1.03 : 0.94} />}
      <Water />
      <Hills />
      <Dock gap={gap} />
      <Store bridge={bridge} metre={metre} />
      <Model make={signaller} position={[gap + 1.6, TOP, -3.3]} rotation-y={-0.65} />
      <Lorry key={gap} crossing={arrived && laid?.off === 0} gap={gap} text={bridge.kind === 'carry' ? `${bridge.weight} t` : null} />
      {before > 0 && (
        <group position={[0, TOP, 0]}>
          <Model make={makeBefore} />
          <Sign text={`${before} m`} height={0.75} position={[(before * metre) / 2, -0.42, WIDE / 2 + 0.05]} />
        </group>
      )}
      <Lifting bridge={bridge} laid={laid} arrived={arrived} gap={gap} metre={metre} />
      {bridge.kind !== 'carry' && (!missed || far - near > 5) && <Measure from={0} to={gap} y={0.55} z={3.2} text={`${bridge.gap} m`} size={size} />}
      {missed && (bridge.kind === 'carry'
        ? <Sign text={`${missed.total} t`} height={1} colour={paint.black} background={paint.safetyYellow} position={[gap / 2, TOP + 1, WIDE / 2]} rotation-y={TURN} />
        : <Measure from={near} to={far} y={TOP + (missed.off > 0 ? 1.5 : 0.35)} z={WIDE / 2 + 0.4} text={`${Math.abs(missed.off)} m`} size={(small ? 1.25 : 0.95) * Math.max(1, (far - near + 9) / 20)} strong />)}
    </>
  );
}

export function Scene(props: Props) {
  const calm = useReducedMotion();
  const { bridge, laid, label } = props;
  const unit = bridge.kind === 'carry' ? 't' : 'm';
  return (
    <Stage label={label} still={calm} shadowReach={26} fallback={<p>{laid?.total ?? '…'} {unit} : {bridge.kind === 'carry' ? bridge.weight : bridge.gap} {unit}</p>}>
      <World {...props} />
    </Stage>
  );
}
