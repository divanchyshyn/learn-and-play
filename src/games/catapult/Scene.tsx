import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, NormalBlending } from 'three';
import type { Group, Mesh, MeshBasicMaterial, Points } from 'three';
import { createRng } from '../../maths';
import { container, CONTAINER, FitCamera, Hills, Model, mooring, paint, Quay, Shade, Sign, Stage, Water } from '../../three';
import { useReducedMotion } from '../../ui';
import { arm, ARM, ball, crew, DECK, DRUM, drum, floats, frame, raft, spar, tape, wire } from './models';
import { armAngle, ballAt, DONE, inCup, LANDS, SCALE, STANDS, tumbled } from './motion';
import type { Tumble } from './motion';
import { helpOn, stepsOn } from './rules';
import type { Landing, LineShot, Shot, SumShot } from './rules';

/** Small steel boxes, so that a miss of 1 m is seen beside them. */
const BOX = 0.4;
const BOX_LONG = CONTAINER[0] * BOX;
const BOX_HIGH = CONTAINER[1] * BOX;
const RAFT_WIDE = 5.4;
/** Further than this nothing is seen. */
const OUT_OF_SIGHT = 140;

const boxes = ['#7c3426', '#23506b', '#8d6a24', '#3f5f4c'].map((colour) => () => container(colour));
const yellowSpar = () => spar(paint.safetyYellow);
const redSpar = () => spar('#a5301e');
const heldWire = wire(DRUM, [Math.cos(ARM.ready) * 4.45, ARM.pivot + Math.sin(ARM.ready) * 4.45 - 0.1]);

export interface Fired extends Landing {
  /** The number of the shot, so that two equal shots in a row are two. */
  id: number;
}

type Clock = RefObject<number>;

function Catapult({ clock, winding }: { clock: Clock; winding: number }) {
  const turning = useRef<Group>(null);
  const crank = useRef<Group>(null);
  const held = useRef<Group>(null);
  useFrame((_, delta) => {
    const time = clock.current;
    turning.current!.rotation.z = time < 0 ? ARM.ready : armAngle(time);
    held.current!.visible = time < 0;
    // The crank follows what the player sets.
    const goal = time < 0 ? -winding * 0.9 : crank.current!.rotation.z;
    crank.current!.rotation.z += (goal - crank.current!.rotation.z) * Math.min(1, delta * 7);
  });
  return (
    <group position={[...STANDS]} scale={SCALE}>
      <Model make={frame} />
      <group ref={turning} position={[0, ARM.pivot, 0]} rotation-z={ARM.ready}><Model make={arm} /></group>
      <group ref={crank} position={[...DRUM, 0]}><Model make={drum} /></group>
      <group ref={held}><Model make={heldWire} /></group>
    </group>
  );
}

function Ball({ clock, fired }: { clock: Clock; fired: Fired | null }) {
  const place = useRef<Group>(null);
  useFrame(() => {
    const time = clock.current;
    const at = Math.min(OUT_OF_SIGHT, fired?.at ?? 0);
    const [x, y] = time < 0 ? inCup(ARM.ready) : ballAt(Math.min(time, LANDS), at);
    // It has done its work when it reaches the boxes or the water.
    place.current!.visible = time < LANDS - (fired?.found === 'hit' ? 0.03 : 0);
    place.current!.position.set(x, y, 0);
  });
  return <group ref={place} scale={SCALE}><Model make={ball} /></group>;
}

const DROPS = 110;

/** Water thrown up where something falls in: drops, and a ring that widens. */
function Splash({ clock, x }: { clock: Clock; x: number }) {
  const drops = useRef<Points>(null);
  const ring = useRef<Mesh>(null);
  const { geometry, speeds } = useMemo(() => {
    const { next } = createRng('splash');
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(new Float32Array(DROPS * 3), 3));
    const thrown = Array.from({ length: DROPS }, () => {
      const around = next() * Math.PI * 2;
      const out = 0.3 + next() ** 2 * 2.2;
      return [Math.cos(around) * out, 3 + next() * 6.5 - out, Math.sin(around) * out] as const;
    });
    return { geometry: made, speeds: thrown };
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    const time = clock.current - LANDS;
    const shown = time >= 0 && time < 2.4;
    drops.current!.visible = shown;
    ring.current!.visible = shown;
    if (!shown) return;
    const at = geometry.getAttribute('position');
    speeds.forEach(([dx, dy, dz], i) => at.setXYZ(i, dx * time, Math.max(-1, dy * time - 4.9 * time * time), dz * time));
    at.needsUpdate = true;
    ring.current!.scale.setScalar(0.4 + time * 1.7);
    (ring.current!.material as MeshBasicMaterial).opacity = 0.5 * (1 - time / 2.4);
  });
  return (
    <group position={[x, 0, 0]}>
      <points ref={drops} geometry={geometry} frustumCulled={false} visible={false}>
        <pointsMaterial size={0.16} color="#eaf0f0" transparent opacity={0.85} depthWrite={false} blending={NormalBlending} />
      </points>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.05} visible={false}>
        <ringGeometry args={[0.82, 1, 40]} />
        <meshBasicMaterial color="#dfe9ea" transparent depthWrite={false} blending={AdditiveBlending} />
      </mesh>
    </group>
  );
}

/** Where something to hit lies, in the picture. */
type Raft = Pick<SumShot, 'from' | 'to' | 'target'>;

/** The boxes on the raft, and how each is thrown when it is hit. */
function stack({ from, to, target }: Raft, count: number): Tumble[] {
  const { next } = createRng(`${from} ${target} ${count}`);
  const long = to - from > 2;
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    // A wall two boxes wide, or two rows along a long raft.
    const place = long
      ? [((Math.floor(i / 2) + 0.5) / Math.ceil(count / 2) - 0.5) * (to - from - 1.2), 0] as const
      : [0, Math.floor(i / 2)] as const;
    return {
      from: [place[0], DECK + 0.02 + BOX_HIGH * (place[1] + 0.5), side * (BOX_LONG / 2 + 0.06)],
      speed: [(long ? 1 : 1.5) * ((i + Math.floor(i / 2)) % 2 ? 1 : -1) * (0.8 + next() * 0.6), 3.2 + next() * 2, side * (long ? 3 + next() : 1.2 + next())],
      spin: [side * (2 + next() * 2.5), (next() - 0.5) * 2, (next() - 0.5) * 5],
    };
  });
}

/** Boxes that have sunk. Nobody sees them before they are hit, and then they are thrown up through the water. */
const sunk = (all: readonly Tumble[]): Tumble[] =>
  all.map(({ from, speed, spin }) => ({ from: [from[0], -0.8, from[2] * 0.7], speed: [speed[0] * 0.7, speed[1] + 3, speed[2] * 0.7], spin }));

function Boxes({ clock, shot, count, hit, under = false }: { clock: Clock; shot: Raft; count: number; hit: boolean; under?: boolean }) {
  const all = useMemo(() => (under ? sunk(stack(shot, count)) : stack(shot, count)), [shot, count, under]);
  const group = useRef<Group>(null);
  useFrame(() => {
    const time = hit ? clock.current - LANDS : -1;
    group.current!.visible = !under || time > 0;
    group.current!.children.forEach((box, i) => {
      const { at, turn } = time > 0 ? tumbled(all[i]!, time) : { at: all[i]!.from, turn: [0, 0, 0] as const };
      box.position.set(at[0], at[1], at[2]);
      box.rotation.set(turn[0], turn[1], turn[2]);
    });
  });
  return (
    <group ref={group}>
      {all.map((_, i) => (
        <group key={i}>
          <Model make={boxes[(i + Math.floor(i / 2)) % boxes.length]!} scale={BOX} position={[0, -BOX_HIGH / 2, 0]} rotation-y={Math.PI / 2} />
        </group>
      ))}
    </group>
  );
}

/** A buoy with a pole, and a sign when there is something to say. */
function Marker({ x, z = 0, make, text = null, turn = 0, size }: { x: number; z?: number; make: () => BufferGeometry; text?: string | null; turn?: number; size: number }) {
  return (
    <group position={[x, 0, z]} scale={size}>
      <Model make={make} />
      {text !== null && <Sign text={text} height={0.62} position={[0, 1.75, 0]} rotation-y={turn} />}
    </group>
  );
}

/** The numbers along the range. */
function Range({ shot, landed, turn, size }: { shot: SumShot; landed: number | null; turn: number; size: number }) {
  const { range, labels, metres, kind, target, from, to, start, known } = shot;
  // The line goes straight to the raft, and nothing floats where something else does.
  const free = useCallback((n: number) => (n < from - 0.3 || n > to + 0.3) && n !== start && n !== known && n !== landed, [from, to, start, known, landed]);
  const numbers = useMemo(() => {
    const end = kind === 'buoys' ? Math.min(100, target + labels) : range;
    return Array.from({ length: Math.floor(end / labels) }, (_, i) => (i + 1) * labels);
  }, [kind, target, labels, range]);
  const seen = numbers.filter(free);
  const make = useCallback(
    () => floats(metres ? Array.from({ length: range }, (_, i) => i + 1).filter((n) => !numbers.includes(n) && free(n)) : [], numbers.filter(free), Math.min(1.6, size)),
    [metres, range, numbers, size, free],
  );
  return (
    <group>
      <Model make={make} />
      {seen.map((n) => (
        <Sign key={n} text={kind === 'buoys' ? String(n / labels) : `${n}`} height={0.6 * size} position={[n, 1.2 * Math.min(1.6, size) + 0.3 * size, 0]} rotation-y={turn} />
      ))}
    </group>
  );
}

interface Props {
  shot: Shot;
  /** How many boxes there are. */
  count: number;
  /** What the player has set, for the crank, or where the aim stands on a line. */
  set: number | null;
  fired: Fired | null;
  /** Looks at where the shot landed, instead of along the range. */
  landing: boolean;
  /** Where the last miss lies, until the task is over. */
  lies: number | null;
  /** The help on a line is there. */
  helped: boolean;
  /** How much the game has shown so far. Null while the player does it. */
  shown: number | null;
  onAim: (at: number) => void;
  label: string;
}

function View({ shot, fired, landing, around }: { shot: SumShot; fired: Fired | null; landing: boolean; around: number }) {
  const wide = useThree((state) => state.size.width > state.size.height * 1.15);
  if (fired && landing) {
    const at = Math.min(OUT_OF_SIGHT, fired.at);
    const [low, high] = [Math.min(at, shot.from), Math.max(at, shot.to)];
    const long = high - low + 6;
    return <FitCamera size={[long, 3.6, 8]} center={[(low + high) / 2, 1.1, 0]} around={around} above={20} margin={1.02} />;
  }
  const back = 6.2;
  const long = shot.range + back + 1;
  return <FitCamera size={[long, wide ? 7 : 6, 5]} center={[long / 2 - back, 2.2, -1]} around={around} above={shot.range > 20 ? 14 : 17} margin={0.98} />;
}

/** The seconds since the shot was fired, or below zero. Everything that flies reads it. */
function useShotClock(id: number | null): Clock {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const clock = useRef(id === null ? -1 : DONE);
  useEffect(() => {
    clock.current = id === null ? -1 : calm ? DONE : 0;
    invalidate();
  }, [id, calm, invalidate]);
  useFrame((_, delta) => {
    if (clock.current < 0 || clock.current >= DONE) return;
    clock.current += Math.min(delta, 0.1);
    invalidate();
  });
  return clock;
}

/** The sea, the quay and the catapult on it. */
const Place = ({ clock, winding }: { clock: Clock; winding: number }) => (
  <>
    <Water />
    <Hills />
    <Quay x={[-9, 0]} z={[-6, 5]} top={STANDS[1]} />
    <Shade position={[STANDS[0] - 0.9, STANDS[1] + 0.02, 0]} size={[6.4, 3]} strength={0.55} />
    {[-4.6, 3.8].map((z) => <Model key={z} make={mooring} position={[-0.8, STANDS[1], z]} scale={0.7} />)}
    <Catapult clock={clock} winding={winding} />
    <Model make={crew} position={[-3.3, STANDS[1], 2.9]} rotation-y={1.05} />
  </>
);

/** A shot that is worked out: a raft on a range with numbers. */
function SumWorld({ shot, count, set, fired, landing, lies, shown }: Props & { shot: SumShot }) {
  const clock = useShotClock(fired?.id ?? null);
  const small = useThree((state) => state.size.width < 500);
  const size = (small ? 1.35 : 1) * (1 + (shot.range - 20) / 40);
  const told = shot.kind === 'more' || shot.kind === 'less' || shot.kind === 'turns' || shot.kind === 'round' || (shown !== null && shown > 0);
  const length = shot.to - shot.from;
  const middle = (shot.from + shot.to) / 2;
  const makeRaft = useCallback(() => raft(length, RAFT_WIDE), [length]);
  const hit = fired?.found === 'hit';
  const red = lies === null ? null : Math.min(OUT_OF_SIGHT, lies);
  const missed = fired && landing && !hit ? red : null;
  const gap = missed === null ? 0 : Math.abs(missed - shot.target);
  const makeTape = useCallback(() => tape(gap), [gap]);
  // From the side when it landed close by, so that the boxes do not hide it.
  const around = missed !== null && gap <= 12 ? -16 : missed !== null ? -45 : shot.range > 60 ? -66 : shot.range > 20 ? -58 : -42;
  const turn = (around * Math.PI) / 180;
  const near = (small ? 1.25 : 1) * (1 + gap / 40);
  const top = DECK + BOX_HIGH * (length > 2 ? 1 : count / 2);
  return (
    <>
      <View shot={shot} fired={fired} landing={landing} around={around} />
      <Place clock={clock} winding={set ?? 0} />
      <Ball clock={clock} fired={fired} />
      <Range shot={shot} landed={red} turn={turn} size={size} />
      <Model make={makeRaft} position={[middle, 0, 0]} />
      <group position={[middle, 0, 0]}><Boxes clock={clock} shot={shot} count={count} hit={hit} /></group>
      {!hit && <Sign text={told ? `${shot.target} m` : '?'} height={0.75 * (landing ? near : size)} position={[shot.target, top + 0.6 * size, 0]} rotation-y={turn} />}
      {shot.start > 0 && !landing && <Marker x={shot.start} make={yellowSpar} text={`${shot.start} m`} turn={turn} size={size} />}
      {shot.known !== null && !landing && <Marker x={shot.known} make={yellowSpar} text={`${shot.known} m`} turn={turn} size={size} />}
      {fired && <Splash clock={clock} x={Math.min(OUT_OF_SIGHT, fired.at)} />}
      {red !== null && red !== shot.start && red !== shot.known && <Marker x={red} make={redSpar} size={missed === null ? size : near} />}
      {missed !== null && <Model make={makeTape} position={[Math.min(missed, shot.target), 0.1, RAFT_WIDE / 2 + 0.5]} />}
    </>
  );
}

/** The line begins so far from the quay, and is this long in the picture, whatever its numbers are. */
const LINE_FROM = 1.4;
const LINE_LONG = 20;

/** A line on the water that shows its two ends. It is seen straight from the side, so that half of it looks like half. */
function LineWorld({ shot, count, set, fired, lies, helped, shown, onAim }: Props & { shot: LineShot }) {
  const { max, target } = shot;
  const clock = useShotClock(fired?.id ?? null);
  const small = useThree((state) => state.size.width < 500);
  const size = small ? 1.3 : 1;
  const metre = LINE_LONG / max;
  const at = (n: number): number => LINE_FROM + n * metre;
  const numbers = useMemo(() => {
    const between = shown !== null ? stepsOn(shot).slice(0, shown) : helped ? helpOn(shot) : [];
    return [0, ...between, max];
  }, [shot, shown, helped, max]);
  // Large on a phone, as long as there is room between them.
  const high = 0.72 * (small ? (numbers.length > 5 ? 1.35 : 1.9) : 1.15);
  const make = useCallback(() => floats([], numbers.map((n) => n * metre), size), [numbers, metre, size]);
  const place = useMemo<Raft>(() => ({ from: -0.6, to: 0.6, target }), [target]);
  const hit = fired?.found === 'hit';
  const aim = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onAim(((event.point.x - LINE_FROM) / LINE_LONG) * max);
  };
  const landed = useMemo(() => fired && { ...fired, at: LINE_FROM + fired.at * (LINE_LONG / max) }, [fired, max]);
  return (
    <>
      <FitCamera size={[LINE_LONG + 9.4, 6.4, 4]} center={[LINE_LONG / 2 - 1.9, 1.7, 0]} around={0} above={13} margin={0.98} />
      <Place clock={clock} winding={((set ?? 0) * 20) / max} />
      <Ball clock={clock} fired={landed} />
      <group position={[LINE_FROM, 0, 0]}>
        <Model make={make} />
        {numbers.map((n) => <Sign key={n} text={String(n)} height={high} position={[n * metre, 1.2 * size + high / 2, 0]} />)}
      </group>
      {/* All of the water by the line can be pressed. */}
      <mesh position={[LINE_FROM + LINE_LONG / 2, 1, 0.5]} onPointerDown={aim} onPointerMove={(event) => event.buttons > 0 && aim(event)}>
        <planeGeometry args={[LINE_LONG + 2, 4.5]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* The aim is gone from where the last shot fell until it is moved. */}
      {set !== null && !hit && set !== lies && <Marker x={at(set)} z={0.9} make={yellowSpar} size={size * 1.15} />}
      {lies !== null && <Marker x={at(lies)} z={0.45} make={redSpar} size={size} />}
      <group position={[at(target), 0, 0]}><Boxes clock={clock} shot={place} count={count} hit={hit} under /></group>
      {hit && <Sign text={String(target)} height={0.9 * size} position={[at(target), 2.6 * size, 0]} />}
      {landed && <Splash clock={clock} x={landed.at} />}
    </>
  );
}

export function Scene(props: Props) {
  const calm = useReducedMotion();
  const { shot, fired, label } = props;
  return (
    <Stage label={label} still={calm} shadowReach={26} fallback={<p>{fallback(shot, fired)}</p>}>
      {shot.kind === 'line' ? <LineWorld {...props} shot={shot} /> : <SumWorld {...props} shot={shot} />}
    </Stage>
  );
}

/** Where there is no 3D. */
function fallback(shot: Shot, fired: Fired | null): string {
  if (shot.kind === 'line') return `0 – ${shot.max}`;
  return fired ? `${fired.at} m` : shot.start > 0 ? `${shot.start} m` : '…';
}
