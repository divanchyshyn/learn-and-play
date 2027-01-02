import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Group } from 'three';
import { useWords } from '../../language/useLanguage';
import { FitCamera, Glow, Hills, Model, paint, Quay, Shade, Sign, Stage, Water } from '../../three';
import type { Lamp, Point } from '../../three';
import { useReducedMotion } from '../../ui';
import { AXLES, charger, ground, LAMP, placeOf, rover, SIGN, STEP, station, TILE, track, WHEEL, wheels } from './models';
import type { Yard } from './rules';
import { effectText, WORDS } from './words';
import styles from './Play.module.css';

const TOP = 2;
const BAR_END = 0.75;
/** Amber while it waits, and green with a lit screen when the battery is right. */
const WAITS: Lamp[] = [{ at: LAMP, colour: '#c07a24' }];
/** The battery is empty. */
const EMPTY: Lamp[] = [{ at: [-BAR_END, 0, 0.12], colour: '#ff5a3c' }];
const CHARGES: Lamp[] = [{ at: LAMP, colour: '#8dffb0' }, { at: [-0.35, 1.55, -0.72], colour: '#5fe08a' }];
/** The rover needs a moment to stop before the cable is put in. */
const STOPS_MS = 650;
const plugged = () => charger(true);
const loose = () => charger(false);
/** Metres per second. */
const SPEED = 6.5;

interface Props {
  yard: Yard;
  path: readonly number[];
  /** Where on the path the rover is, and what its battery holds there. */
  step: number;
  charge: number;
  /** What the rover carries above it: the number, or only a bar that fills and empties. */
  gauge: 'number' | 'bar';
  /** It has come to the station with the right charge. */
  solved: boolean;
  onTile: (tile: number) => void;
  label: string;
}

function Station({ goal, size, solved }: { goal: number; size: number; solved: boolean }) {
  const calm = useReducedMotion();
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    if (!solved) return;
    const wait = setTimeout(() => setStopped(true), calm ? 0 : STOPS_MS);
    return () => {
      clearTimeout(wait);
      setStopped(false);
    };
  }, [solved, calm]);
  const connected = solved && stopped;
  return (
    <>
      <Model make={station} />
      <Model make={connected ? plugged : loose} />
      <Glow key={String(connected)} lamps={connected ? CHARGES : WAITS} size={connected ? 2.4 : 1.2} />
      <Sign text={String(goal)} height={0.95 * size} position={[...SIGN.at]} rotation-x={SIGN.lean} colour={connected ? paint.black : '#ffffff'} background={connected ? '#8dffb0' : '#1d6343'} />
    </>
  );
}

const BAR = 1.5;

/** How full the battery is, without a number. A mark shows what the station needs: a miss is seen, and never counted. */
function Bar({ charge, full, goal, size }: { charge: number; full: number; goal: number; size: number }) {
  const share = Math.max(0, Math.min(1, charge / full));
  return (
    <group position={[0, 2.25, 0]} rotation-x={-0.5} scale={size * 1.15}>
      <mesh>
        <boxGeometry args={[BAR + 0.16, 0.56, 0.08]} />
        <meshStandardMaterial color="#1b252b" roughness={0.5} metalness={0.4} />
      </mesh>
      {share > 0 && (
        <mesh position={[(BAR * (share - 1)) / 2, 0, 0.05]}>
          <boxGeometry args={[BAR * share, 0.4, 0.05]} />
          <meshStandardMaterial color="#ffcf52" emissive="#ffb72a" emissiveIntensity={0.7} />
        </mesh>
      )}
      <mesh position={[BAR * (goal / full - 0.5), 0, 0.09]}>
        <boxGeometry args={[0.06, 0.62, 0.04]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.5} />
      </mesh>
      {share === 0 && <Glow lamps={EMPTY} size={1.4} />}
    </group>
  );
}

/** Drives towards the tile it should be on, and turns to where it is going. */
function Rover({ yard, path, step, charge, gauge, size }: Pick<Props, 'yard' | 'path' | 'step' | 'charge' | 'gauge'> & { size: number }) {
  const place = useRef<Group>(null);
  const body = useRef<Group>(null);
  const axles = useRef<Group>(null);
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  /** Where on the way it is going, and the way back that is left when it returns to the start. */
  const at = path[step]!;
  const route = useRef<{ path: readonly number[]; step: number; queue: number[] } | null>(null);
  useEffect(() => invalidate(), [path, step, invalidate]);
  const placed = useRef(false);
  useFrame((_, delta) => {
    const { position } = place.current!;
    const before = route.current;
    if (!before || before.path !== path || before.step !== step) {
      // Back to the start it drives the way it came, and faster.
      const back = before && before.path === path && step === 0 && before.step > 1 ? path.slice(0, before.step).reverse() : [];
      route.current = { path, step, queue: back };
    }
    const now = route.current!;
    const goTo = now.queue[0] ?? at;
    const [x, z] = placeOf(yard, goTo);
    if (!placed.current || calm) {
      position.set(x, TOP + STEP, z);
      placed.current = true;
      now.queue.length = 0;
      return;
    }
    const dx = x - position.x;
    const dz = z - position.z;
    const far = Math.sqrt(dx * dx + dz * dz);
    if (far < 0.005) {
      if (now.queue.length > 0) {
        now.queue.shift();
        invalidate();
      }
      return;
    }
    const move = Math.min(far, Math.min(delta, 0.1) * SPEED * (now.queue.length > 0 ? 2.5 : 1));
    position.x += (dx / far) * move;
    position.z += (dz / far) * move;
    const turn = body.current!.rotation.y;
    const rest = Math.atan2(-dz, dx) - turn;
    body.current!.rotation.y = turn + Math.atan2(Math.sin(rest), Math.cos(rest)) * Math.min(1, delta * 14);
    const wheelsTurn = axles.current!.children;
    for (let i = 0; i < wheelsTurn.length; i += 1) wheelsTurn[i]!.rotation.z -= move / WHEEL;
    invalidate();
  });
  const { show } = useWords(WORDS);
  return (
    <group ref={place}>
      <group ref={body}>
        <Model make={rover} />
        <group ref={axles}>{AXLES.map((offset) => <group key={offset} position={[offset, WHEEL, 0]}><Model make={wheels} /></group>)}</group>
        <Shade position={[0, 0.02, 0]} size={[2.6, 1.9]} strength={0.6} />
      </group>
      {gauge === 'bar'
        ? <Bar charge={charge} full={yard.full} goal={yard.goal} size={size} />
        : <Sign text={show(charge)} height={0.85 * size} position={[0, 2.25, 0]} rotation-x={-0.5} colour={paint.black} background="#ffcf52" />}
    </group>
  );
}

function World({ yard, path, step, charge, gauge, solved, onTile }: Omit<Props, 'label'>) {
  const { wide, high, tiles } = yard;
  const small = useThree((state) => state.size.width < 500);
  const makeGround = useCallback(() => ground({ wide, high, tiles }), [wide, high, tiles]);
  const makeTrack = useCallback(() => track(path.map((tile): Point => {
    const [x, z] = placeOf({ wide, high }, tile);
    return [x, 0, z];
  })), [path, wide, high]);
  const [stationX, stationZ] = placeOf(yard, yard.station);
  const [long, deep] = [wide * TILE, high * TILE];

  const press = (event: ThreeEvent<MouseEvent>) => {
    const [column, row] = [Math.floor((event.point.x + long / 2) / TILE), Math.floor((event.point.z + deep / 2) / TILE)];
    if (column >= 0 && row >= 0 && column < wide && row < high) onTile(row * wide + column);
  };
  const size = small ? 1.1 : 0.95;
  return (
    <>
      <FitCamera size={[long + 0.8, 1.6, deep + 0.8]} center={[0, TOP + 0.7, -0.2]} around={0} above={52} margin={1.03} />
      <Water />
      <Hills />
      <Quay x={[-40, 40]} z={[-deep / 2 - 5, deep / 2 + 3.5]} top={TOP} />
      <group position={[0, TOP, 0]}>
        <Model make={makeGround} />
        {tiles.map((tile, i) => {
          if (!tile || tile === 'wall') return null;
          const [x, z] = placeOf(yard, i);
          const gives = 'by' in tile ? tile.by > 0 : 'times' in tile;
          return (
            <Sign
              key={i}
              text={effectText(tile)}
              height={0.84}
              // Beside the middle, where the planned line runs.
              position={[x + 0.6, STEP + 0.06, z + 0.78]}
              rotation-x={-Math.PI / 2}
              colour="#ffffff"
              background={gives ? '#1d6343' : '#7b2f17'}
            />
          );
        })}
        <group position={[stationX, 0, stationZ]}>
          <Station goal={yard.goal} size={size} solved={solved} />
        </group>
        <group position={[0, STEP + 0.09, 0]}><Model make={makeTrack} castShadow={false} /></group>
        <mesh rotation-x={-Math.PI / 2} position-y={STEP} onClick={press}>
          <planeGeometry args={[long, deep]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <Rover key={`${yard.start} ${yard.charge} ${yard.goal}`} yard={yard} path={path} step={step} charge={charge} gauge={gauge} size={size} />
    </>
  );
}

/** The yard as text, for devices without 3D. */
function Map({ yard, path, step, charge, gauge }: Omit<Props, 'label' | 'onTile' | 'solved'>) {
  const { show } = useWords(WORDS);
  return (
    <div className={styles.map} style={{ gridTemplateColumns: `repeat(${yard.wide}, 1fr)` }}>
      {yard.tiles.map((tile, i) => (
        <span key={i} data-planned={path.includes(i)}>
          {i === path[step] ? `[${gauge === 'bar' ? '…' : show(charge)}]` : i === yard.station ? `= ${yard.goal}` : tile === 'wall' ? '×' : tile ? effectText(tile) : '·'}
        </span>
      ))}
    </div>
  );
}

export function Scene(props: Props) {
  const { label, ...rest } = props;
  const calm = useReducedMotion();
  return (
    <Stage label={label} still={calm} shadowReach={16} fallback={<Map {...rest} />}>
      <World {...rest} />
    </Stage>
  );
}
