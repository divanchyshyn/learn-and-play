import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Group } from 'three';
import { useWords } from '../../language/useLanguage';
import { FitCamera, Glow, Hills, Model, paint, Quay, Shade, Sign, Stage, Water } from '../../three';
import type { Lamp, Point } from '../../three';
import { useReducedMotion } from '../../ui';
import { AXLES, charger, ground, placeOf, rover, STEP, station, TILE, track, WHEEL, wheels } from './models';
import type { Yard } from './rules';
import { effectText, WORDS } from './words';
import styles from './Play.module.css';

const TOP = 2;
/** Amber while it waits, and green with a lit screen when the battery is right. */
const WAITS: Lamp[] = [{ at: [0.6, 3.75, -1], colour: '#8a5a20' }];
const CHARGES: Lamp[] = [{ at: [0.6, 3.75, -1], colour: '#8dffb0' }, { at: [-0.35, 1.55, -0.72], colour: '#5fe08a' }];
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
      <Sign text={String(goal)} height={0.95 * size} position={[0.6, 3.1, -0.93]} rotation-x={-0.35} colour={connected ? paint.black : '#ffffff'} background={connected ? '#8dffb0' : '#1d6343'} />
    </>
  );
}

/** Drives towards the tile it should be on, and turns to where it is going. */
function Rover({ yard, at, charge, size }: { yard: Yard; at: number; charge: number; size: number }) {
  const place = useRef<Group>(null);
  const body = useRef<Group>(null);
  const axles = useRef<Group>(null);
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const [x, z] = placeOf(yard, at);
  useEffect(() => invalidate(), [x, z, invalidate]);
  const placed = useRef(false);
  useFrame((_, delta) => {
    const { position } = place.current!;
    if (!placed.current || calm) {
      position.set(x, TOP + STEP, z);
      placed.current = true;
      return;
    }
    const [dx, dz] = [x - position.x, z - position.z];
    const far = Math.hypot(dx, dz);
    if (far < 0.005) return;
    const move = Math.min(far, Math.min(delta, 0.1) * SPEED);
    position.x += (dx / far) * move;
    position.z += (dz / far) * move;
    const goal = Math.atan2(-dz, dx);
    const turn = body.current!.rotation.y;
    const rest = Math.atan2(Math.sin(goal - turn), Math.cos(goal - turn));
    body.current!.rotation.y = turn + rest * Math.min(1, delta * 14);
    for (const axle of axles.current!.children) axle.rotation.z -= move / WHEEL;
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
      <Sign text={show(charge)} height={0.85 * size} position={[0, 2.25, 0]} rotation-x={-0.5} colour={paint.black} background="#ffcf52" />
    </group>
  );
}

function World({ yard, path, step, charge, solved, onTile }: Omit<Props, 'label'>) {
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
      <Rover key={`${yard.start} ${yard.charge} ${yard.goal}`} yard={yard} at={path[step]!} charge={charge} size={size} />
    </>
  );
}

/** The yard as text, for devices without 3D. */
function Map({ yard, path, step, charge }: Omit<Props, 'label' | 'onTile' | 'solved'>) {
  const { show } = useWords(WORDS);
  return (
    <div className={styles.map} style={{ gridTemplateColumns: `repeat(${yard.wide}, 1fr)` }}>
      {yard.tiles.map((tile, i) => (
        <span key={i} data-planned={path.includes(i)}>
          {i === path[step] ? `[${show(charge)}]` : i === yard.station ? `= ${yard.goal}` : tile === 'wall' ? '×' : tile ? effectText(tile) : '·'}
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
