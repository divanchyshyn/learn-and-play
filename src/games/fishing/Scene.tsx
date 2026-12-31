import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { DoubleSide, MathUtils, PlaneGeometry } from 'three';
import type { BufferGeometry, Group, Mesh } from 'three';
import { useWords } from '../../language/useLanguage';
import { boatWindows, FitCamera, Glow, Hills, Model, Sign, Stage, Surface, Water } from '../../three';
import type { Extra, Lamp } from '../../three';
import { useReducedMotion } from '../../ui';
import { fishOf, lengthOf } from '../../three/life/fish';
import { Drifting, Gulls, Particles, Visitors } from './LifeScene';
import type { Spray } from './LifeScene';
import { BACK, BEAM, BOARD, boat, DISPLAY, find, FRONT, lineShape, MIDDLE, reef, sand, weed } from './models';
import type { Order, Outcome } from './rules';
import { BELOW, swimmer, tick } from '../../three/sea';
import { farWater, moveHull, nearWater, ripple, SAND, SUNK } from './sea';
import { scaleText, sumOf, WORDS } from './words';
import styles from './Play.module.css';

/** The picture looks away from the evening sun, so that it shines on the boat and the fish. */
const FACES = -84;
/** Seconds a fish takes from the sea to the beam. */
const HAUL = 0.9;
/** Seconds the scale swings before it shows the weight, and before the boat leaves with a catch that is right. */
export const WEIGHS = 0.8;
const STAYS = 1.1;

interface Props {
  order: Order;
  /** Counts the orders, so that a new boat comes for each. */
  trip: number;
  caught: readonly number[];
  outcome: Outcome | null;
  onFish: (fish: number) => void;
  label: string;
}

/** Where the boat is, for the catch that hangs from it. */
type Moored = RefObject<{ x: number; y: number }>;

const smooth = (t: number): number => {
  const s = MathUtils.clamp(t, 0, 1);
  return s * s * (3 - 2 * s);
};

/** One fish: it swims at its place, or hangs from the beam on a line. */
function Fish({ weight, heaviest, place, count, hangs, moored, spray, onPress }: { weight: number; heaviest: number; place: number; count: number; hangs: { nr: number; of: number } | null; moored: Moored; spray: RefObject<Spray | null>; onPress: () => void }) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const whole = useRef<Group>(null);
  const body = useRef<Group>(null);
  const label = useRef<Group>(null);
  const line = useRef<Mesh>(null);
  const long = lengthOf(weight, heaviest);
  const geometry = fishOf(weight, place);
  const { material, beat, reach, depth } = useMemo(() => swimmer({ phase: place * 2.1 }), [place]);
  useEffect(() => () => material.dispose(), [material]);
  const shape = useMemo(() => lineShape(), []);
  useEffect(() => () => shape.dispose(), [shape]);

  const row = Math.floor(place / 2);
  const rows = Math.ceil(count / 2);
  const ahead = (place + row) % 2 ? 1 : -1;
  const home = {
    x: (place % 2 ? 1.75 : -1.75) + ahead * 0.35,
    y: -1.35 - (row * 2.75) / Math.max(1, rows - 1),
    z: -0.35 - ((place * 7) % 5) * 0.12,
  };
  /** From 0 in the sea to 1 on the beam, and along the beam. */
  const up = useRef(hangs ? 1 : 0);
  const along = useRef<number | null>(null);
  const space = hangs ? Math.min(0.85, (BEAM.half * 2) / hangs.of) : 0;
  /** Seconds since it came, and since it last dripped or let a bubble go. */
  const age = useRef(0);
  const wet = useRef(0);
  const goalX = hangs ? BEAM.x + (hangs.nr - (hangs.of - 1) / 2) * space : null;
  const goal = hangs ? 1 : 0;
  useEffect(() => invalidate(), [goal, goalX, invalidate]);

  useFrame(({ clock }, delta) => {
    const pass = Math.min(delta, 0.1);
    up.current = calm ? goal : MathUtils.clamp(up.current + Math.sign(goal - up.current) * Math.min(Math.abs(goal - up.current), pass / HAUL), 0, 1);
    if (goalX !== null) along.current = along.current === null || calm ? goalX : MathUtils.damp(along.current, goalX, 7, pass);
    const t = up.current;
    age.current += pass;
    // It swims in from the side that it looks away from, one after another.
    const comes = calm || hangs ? 1 : 1 - (1 - MathUtils.clamp((age.current - place * 0.13) / 1.9, 0, 1)) ** 3;
    const beamX = (along.current ?? home.x) + moored.current.x;
    const time = calm ? 0 : clock.elapsedTime;
    // First it turns towards the line, then it goes straight up along the side of the boat.
    const across = smooth(t / 0.45);
    const rise = smooth((t - 0.25) / 0.75);
    const turn = smooth(t / 0.4);
    const drift = calm ? 0 : Math.sin(time * 0.42 + place * 1.7);
    const free = 1 - turn;
    const swing = calm ? 0 : Math.sin(time * 1.3 + place) * 0.03 * rise;
    const x = MathUtils.lerp(home.x + drift * 0.14 - ahead * 7 * (1 - comes), beamX, across) + swing * long * 0.5;
    const y = MathUtils.lerp(home.y + (calm ? 0 : Math.sin(time * 0.7 + place) * 0.07), BEAM.y + moored.current.y - 0.28 - long / 2, rise);
    const z = MathUtils.lerp(home.z, BEAM.z, across);
    const before = whole.current!.position.y;
    whole.current!.position.set(x, y, z);
    // Free, it turns a little as it drifts, and leans the way it goes.
    const lean = calm ? 0 : Math.cos(time * 0.7 + place) * 0.09 * ahead * free;
    body.current!.rotation.set(0, calm ? 0 : Math.sin(time * 0.6 + place * 2.3) * 0.22 * free, ahead * turn * (Math.PI / 2) + swing + lean);
    depth.value = y;
    if (!calm && t > 0 && spray.current) {
      if (before < 0 !== y < 0 && t < 1) {
        spray.current.splash(x, z, MathUtils.clamp(long, 0.6, 1.6));
        ripple(x);
      }
      if (t === 1) wet.current += pass;
      else wet.current = 0;
      // Bubbles on the way up, and water that runs off it when it hangs.
      if (y < -0.2) spray.current.bubble(x, y, z);
      else if (t === 1 && wet.current < 3 && Math.floor(wet.current * 11) !== Math.floor((wet.current - pass) * 11)) spray.current.drip(x, y - long / 2, z);
    }
    label.current!.position.set(MathUtils.lerp(-ahead * (long / 2 + 0.12 + (weight > 9 ? 0.43 : 0.3)), 0, turn), MathUtils.lerp(0, -long / 2 - 0.34, turn), 0.1);
    // The line runs from the beam to the mouth.
    const angle = ahead * turn * (Math.PI / 2);
    const mouth = { x: x + Math.cos(angle) * ahead * long * 0.49, y: y + Math.sin(angle) * ahead * long * 0.49 };
    const thread = line.current!;
    thread.visible = t > 0;
    const [dx, dy] = [mouth.x - beamX, mouth.y - (BEAM.y + moored.current.y)];
    thread.position.set(beamX, BEAM.y + moored.current.y, z);
    thread.scale.set(1, Math.hypot(dx, dy), 1);
    thread.rotation.z = Math.atan2(dx, -dy);
    // It fights while it is hauled, and hangs still afterwards.
    beat.value += calm ? 0 : pass * (t > 0 && t < 1 ? 16 : MathUtils.lerp(11, 4.5, comes));
    reach.value = MathUtils.lerp(1, t === 1 ? 0.12 : 1.3, turn);
    if (t !== goal) invalidate();
  });

  const press = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    onPress();
  };
  return (
    <>
      <group ref={whole}>
        <group ref={body}>
          <mesh layers-mask={BELOW} geometry={geometry} material={material} scale={long} rotation-y={ahead > 0 ? 0 : Math.PI} castShadow receiveShadow />
          <mesh visible={false} onClick={press} position-x={-ahead * 0.35}>
            <boxGeometry args={[long + 0.9, Math.max(0.75, long * 0.4), 0.5]} />
          </mesh>
        </group>
        <group ref={label}><Sign text={String(weight)} height={weight > 99 ? 0.46 : 0.6} {...(hangs ? { colour: '#1a1405', background: '#f0a92e', glow: 0.7 } : { colour: '#fff3dc', background: '#0a2f42', glow: 0.9 })} renderOrder={3} /></group>
      </group>
      <mesh ref={line} geometry={shape}><meshStandardMaterial color="#d8d8cc" roughness={0.6} /></mesh>
    </>
  );
}

const lamps = (colour: string): Lamp[] => [{ at: [DISPLAY[0] + 0.84, DISPLAY[1] + 0.5, DISPLAY[2]], colour }];
/** On the mast, and the green one that every boat has on this side. */
const LIT: Lamp[] = [{ at: [0.6, 3.67, MIDDLE] }, { at: [0.6, 3.47, MIDDLE] }, { at: [1.5, 2.2, MIDDLE + 0.62], colour: '#3cff9a' }];
const GREEN = lamps('#7dff9f');
const RED = lamps('#ff8a5c');

/** Comes in from the sea, rocks a little, and leaves with a catch that is right. */
function Boat({ order, caught, outcome, moored }: { order: Order; caught: readonly number[]; outcome: Outcome | null; moored: Moored }) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const { sign } = useWords(WORDS);
  const hull = useRef<Group>(null);
  const done = useRef(0);
  const right = outcome?.kind === 'right';
  const windows = useMemo(() => boatWindows(), []);
  useEffect(() => () => windows.dispose(), [windows]);
  useEffect(() => invalidate(), [right, invalidate]);
  useFrame(({ clock }, delta) => {
    const at = moored.current;
    const pass = Math.min(delta, 0.1);
    const before = at.x;
    if (calm) at.x = 0;
    else {
      done.current = right ? done.current + pass : 0;
      const away = done.current - STAYS;
      at.x = away > 0 ? 0.9 * away * away * 1.6 : MathUtils.damp(at.x, 0, 3.2, pass);
      at.y = Math.sin(clock.elapsedTime * 1.1) * 0.03;
    }
    const speed = calm || pass === 0 ? 0 : (at.x - before) / pass;
    moveHull(at.x, speed);
    hull.current!.position.set(at.x, at.y, 0);
    // The bow lifts when it goes fast.
    hull.current!.rotation.z = calm ? 0 : Math.sin(clock.elapsedTime * 0.8) * 0.01 + Math.min(4, Math.abs(speed)) * 0.012;
  });
  return (
    <group ref={hull}>
      <Model make={boat} />
      <mesh geometry={windows} position-z={MIDDLE}><meshStandardMaterial color="#2b1c0c" emissive="#ffb35c" emissiveIntensity={0.95} roughness={0.15} /></mesh>
      <Glow lamps={LIT} size={0.75} />
      <Sign text={sign(order)} height={order.kind === 'cut' ? 0.35 : 0.54} position={[...BOARD]} colour="#fff6e0" background={null} glow={0.8} />
      <Sign text={scaleText(order, caught, outcome)} height={0.5} position={[...DISPLAY]} colour={right ? '#5dff8c' : '#ffb02e'} background={null} glow={1} />
      {outcome && <Glow lamps={right ? GREEN : RED} size={0.9} />}
    </group>
  );
}

/** Something in the water, in one draw call. */
function Sunk({ make, extra, shadow = false }: { make: () => BufferGeometry; extra: Extra; shadow?: boolean }) {
  const geometry = useMemo(() => make(), [make]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh layers-mask={BELOW} geometry={geometry} castShadow={shadow} receiveShadow><Surface extra={extra} side={DoubleSide} /></mesh>;
}

/** The boat that came for this order, its catch, and what lies on the bottom this time. */
function Visit({ order, trip, caught, outcome, onFish }: Omit<Props, 'label'>) {
  const calm = useReducedMotion();
  const moored = useRef({ x: calm ? 0 : -8, y: 0 });
  const spray = useRef<Spray>(null);
  const lost = useCallback(() => find(trip), [trip]);
  return (
    <>
      <Sunk make={lost} extra={SUNK} shadow />
      <Particles ref={spray} />
      <Boat order={order} caught={caught} outcome={outcome} moored={moored} />
      {order.fish.map((weight, i) => {
        const nr = caught.indexOf(i);
        return <Fish key={i} weight={weight} heaviest={Math.max(...order.fish)} place={i} count={order.fish.length} hangs={nr < 0 ? null : { nr, of: caught.length }} moored={moored} spray={spray} onPress={() => onFish(i)} />;
      })}
    </>
  );
}

/** The sea and all around it. It stays from one order to the next. */
function World({ children }: { children: ReactNode }) {
  const calm = useReducedMotion();
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    camera.layers.mask |= BELOW;
  }, [camera]);
  const { pane, crest, far, near } = useMemo(() => ({ pane: new PlaneGeometry(60, 9).translate(0, -4.5, 0), crest: new PlaneGeometry(60, 10).translate(0, -4, 0), far: farWater(), near: nearWater() }), []);
  useEffect(() => () => {
    pane.dispose();
    crest.dispose();
    far.dispose();
    near.dispose();
  }, [pane, crest, far, near]);
  useFrame((_, delta) => {
    if (!calm) tick(Math.min(delta, 0.1));
  });
  return (
    <>
      <FitCamera size={[0.6, 8.3, 7.4]} center={[0, -0.35, 0]} around={FACES} above={2.5} margin={1.02} />
      <Hills />
      <group rotation-y={(FACES * Math.PI) / 180}>
        {/* The surface ends at the front of the picture, and the water is seen from the side below it. */}
        <group position={[0, 0, FRONT - 800]}><Water /></group>
        <mesh layers-mask={BELOW} geometry={pane} position={[0, 0, BACK]} material={far} />
        <Sunk make={sand} extra={SAND} />
        <Sunk make={reef} extra={SUNK} shadow />
        <Sunk make={weed} extra={SUNK} />
        <Drifting />
        {!calm && <Visitors />}
        {!calm && <Gulls />}
        <mesh layers-mask={BELOW} geometry={crest} position={[0, 0, FRONT + 0.03]} material={near} renderOrder={2} />
        {children}
      </group>
    </>
  );
}

export function Scene(props: Props) {
  const { label, ...rest } = props;
  const calm = useReducedMotion();
  const { sign } = useWords(WORDS);
  const fallback = <p className={styles.plain}>{sign(rest.order)}<br />{sumOf(rest.order, rest.caught) || '–'}</p>;
  return (
    <Stage label={label} still={calm} shadowReach={8} fallback={fallback}>
      <World>
        {/* A new boat for every order. */}
        <Visit key={rest.trip} {...rest} />
      </World>
    </Stage>
  );
}
