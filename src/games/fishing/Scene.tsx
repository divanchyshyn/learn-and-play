import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { DoubleSide, MathUtils, MeshStandardMaterial } from 'three';
import type { Group, Mesh } from 'three';
import { useWords } from '../../language/useLanguage';
import { FitCamera, Glow, Hills, Model, Sign, Stage, Water } from '../../three';
import type { Lamp } from '../../three';
import { useReducedMotion } from '../../ui';
import { fishOf, lengthOf } from './fish';
import { BEAM, BOARD, boat, DISPLAY, distance, floor, FRONT, lineShape } from './models';
import type { Order, Outcome } from './rules';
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

/** Skin that shines a little when wet, and a tail that beats. */
function fishMaterial(phase: number) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.12, side: DoubleSide });
  const beat = { value: phase };
  const reach = { value: 1 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBeat = beat;
    shader.uniforms.uReach = reach;
    shader.vertexShader = `uniform float uBeat;\nuniform float uReach;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nfloat back = 0.5 - position.x;\ntransformed.z += uReach * 0.075 * pow(back, 1.8) * sin(uBeat + position.x * 4.7);',
    );
  };
  return { material, beat, reach };
}

/** One fish: it swims at its place, or hangs from the beam on a line. */
function Fish({ weight, heaviest, place, count, hangs, moored, onPress }: { weight: number; heaviest: number; place: number; count: number; hangs: { nr: number; of: number } | null; moored: Moored; onPress: () => void }) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const whole = useRef<Group>(null);
  const body = useRef<Group>(null);
  const label = useRef<Group>(null);
  const line = useRef<Mesh>(null);
  const long = lengthOf(weight, heaviest);
  const geometry = fishOf(weight, place);
  const { material, beat, reach } = useMemo(() => fishMaterial(place * 2.1), [place]);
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
  const goalX = hangs ? BEAM.x + (hangs.nr - (hangs.of - 1) / 2) * space : null;
  const goal = hangs ? 1 : 0;
  useEffect(() => invalidate(), [goal, goalX, invalidate]);

  useFrame(({ clock }, delta) => {
    const pass = Math.min(delta, 0.1);
    up.current = calm ? goal : MathUtils.clamp(up.current + Math.sign(goal - up.current) * Math.min(Math.abs(goal - up.current), pass / HAUL), 0, 1);
    if (goalX !== null) along.current = along.current === null || calm ? goalX : MathUtils.damp(along.current, goalX, 7, pass);
    const t = up.current;
    const beamX = (along.current ?? home.x) + moored.current.x;
    const time = calm ? 0 : clock.elapsedTime;
    // First it turns towards the line, then it goes straight up along the side of the boat.
    const across = smooth(t / 0.45);
    const rise = smooth((t - 0.25) / 0.75);
    const turn = smooth(t / 0.4);
    const drift = calm ? 0 : Math.sin(time * 0.5 + place * 1.7);
    const swing = calm ? 0 : Math.sin(time * 1.3 + place) * 0.03 * rise;
    const x = MathUtils.lerp(home.x + drift * 0.09, beamX, across) + swing * long * 0.5;
    const y = MathUtils.lerp(home.y + Math.sin(time * 0.8 + place) * (calm ? 0 : 0.03), BEAM.y + moored.current.y - 0.28 - long / 2, rise);
    const z = MathUtils.lerp(home.z, BEAM.z, across);
    whole.current!.position.set(x, y, z);
    body.current!.rotation.set(0, 0, ahead * turn * (Math.PI / 2) + swing);
    label.current!.position.set(MathUtils.lerp(-ahead * (long / 2 + 0.5), 0, turn), MathUtils.lerp(0, -long / 2 - 0.34, turn), 0.1);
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
    beat.value += calm ? 0 : pass * MathUtils.lerp(4.5, 16, t > 0 && t < 1 ? 1 : 0);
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
          <mesh geometry={geometry} material={material} scale={long} rotation-y={ahead > 0 ? 0 : Math.PI} castShadow receiveShadow />
          <mesh visible={false} onClick={press} position-x={-ahead * 0.35}>
            <boxGeometry args={[long + 0.9, Math.max(0.75, long * 0.4), 0.5]} />
          </mesh>
        </group>
        <group ref={label}><Sign text={String(weight)} height={weight > 99 ? 0.44 : 0.58} colour="#14242c" background={hangs ? '#ffcf52' : '#f2f3ef'} /></group>
      </group>
      <mesh ref={line} geometry={shape}><meshStandardMaterial color="#d8d8cc" roughness={0.6} /></mesh>
    </>
  );
}

const lamps = (colour: string): Lamp[] => [{ at: [DISPLAY[0] + 0.78, DISPLAY[1] + 0.42, DISPLAY[2]], colour }];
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
  useEffect(() => invalidate(), [right, invalidate]);
  useFrame(({ clock }, delta) => {
    const at = moored.current;
    const pass = Math.min(delta, 0.1);
    if (calm) at.x = 0;
    else {
      done.current = right ? done.current + pass : 0;
      const away = done.current - STAYS;
      at.x = away > 0 ? 0.9 * away * away * 1.6 : MathUtils.damp(at.x, 0, 3.2, pass);
      at.y = Math.sin(clock.elapsedTime * 1.1) * 0.03;
    }
    hull.current!.position.set(at.x, at.y, 0);
    hull.current!.rotation.z = calm ? 0 : Math.sin(clock.elapsedTime * 0.8) * 0.008;
  });
  return (
    <group ref={hull}>
      <Model make={boat} />
      <Sign text={sign(order)} height={order.kind === 'cut' ? 0.35 : 0.54} position={[...BOARD]} colour="#ffffff" background="#1d6343" />
      <Sign text={scaleText(order, caught, outcome)} height={0.5} position={[...DISPLAY]} colour={right ? '#7dffa0' : '#ffcf7a'} background="#0d1214" />
      {outcome && <Glow lamps={right ? GREEN : RED} size={0.9} />}
    </group>
  );
}

function World({ order, trip, caught, outcome, onFish }: Omit<Props, 'label'>) {
  const calm = useReducedMotion();
  const moored = useRef({ x: calm ? 0 : -8, y: 0 });
  const back = useMemo(() => distance(), []);
  useEffect(() => () => back.dispose(), [back]);
  return (
    <>
      <FitCamera size={[0.6, 8.3, 7.4]} center={[0, -0.35, 0]} around={FACES} above={2.5} margin={1.02} />
      <Hills />
      <group rotation-y={(FACES * Math.PI) / 180}>
        {/* The surface ends at the front of the picture, and the water is seen from the side below it. */}
        <group position={[0, 0, FRONT - 800]}><Water /></group>
        <Model make={floor} />
        <mesh geometry={back} position-z={-9}><meshBasicMaterial vertexColors /></mesh>
        <mesh position={[0, -4.5, FRONT + 0.02]} renderOrder={2}>
          <planeGeometry args={[90, 9]} />
          <meshBasicMaterial color="#2f8590" transparent opacity={0.24} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0, FRONT + 0.03]}>
          <boxGeometry args={[90, 0.035, 0.02]} />
          <meshBasicMaterial color="#b9d8d4" />
        </mesh>
        <Boat key={trip} order={order} caught={caught} outcome={outcome} moored={moored} />
        {order.fish.map((weight, i) => {
          const nr = caught.indexOf(i);
          return <Fish key={`${trip} ${i}`} weight={weight} heaviest={Math.max(...order.fish)} place={i} count={order.fish.length} hangs={nr < 0 ? null : { nr, of: caught.length }} moored={moored} onPress={() => onFish(i)} />;
        })}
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
      {/* A new boat for every order. */}
      <World key={rest.trip} {...rest} />
    </Stage>
  );
}
