import { useFrame, useThree } from '@react-three/fiber';
import { Fragment, useEffect, useMemo, useRef } from 'react';
import { DoubleSide, MathUtils, MeshStandardMaterial, QuadraticBezierCurve3, TubeGeometry, Vector3 } from 'three';
import type { BufferGeometry, CanvasTexture, Group } from 'three';
import { FitCamera, Glow, Hills, Model, Quay, Sign, Stage, Water } from '../../three';
import type { Lamp } from '../../three';
import { useReducedMotion } from '../../ui';
import { Flat } from './Pictures';
import { boardAt, boardStep, BOARD, casing, cloth, FLAG, flagAt, flagGeometry, frame, mast, POSTS, rigging, rocks, shapeFlag } from './models';
import { SIGNS } from './rules';
import type { Sign as FlagSign } from './rules';
import type { Board, Flag, View } from './view';

/** The top of the breakwater. */
const TOP = 2;
/** Turned towards the evening sun, so that it shines on the cloth. */
const FACES = -55;
const TURN = (FACES * Math.PI) / 180;
/** The camera keeps a box of the world in the picture, and the line of flags lies slantwise in it. */
const across = (metres: number, high: number): [number, number, number] => [metres * Math.cos(TURN), high, metres * Math.abs(Math.sin(TURN))];
const AMBER = '#ffbe55';
const YELLOW = '#ffc044';
const TOP_LAMP: Lamp[] = [{ at: [-POSTS, 6.95, 0], colour: '#ffc98a' }];

interface Props {
  /** Another for each task, so that its flags are run up and its boards are new. The mast and the harbour stay. */
  trip: string;
  view: View;
  /** Pressing a flag of the line, when one of them is to be changed. */
  onPress?: (place: number) => void;
  label: string;
}

const press = (onPress: Props['onPress'], place: number) => (onPress
  ? (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    onPress(place);
  }
  : undefined);

type Cloths = Readonly<Record<FlagSign, CanvasTexture>>;

/** A flag on its line. It is run up when it comes. */
function Cloth({ sign, limp, place, cloths }: { sign: FlagSign; limp: boolean; place: number; cloths: Cloths }) {
  const calm = useReducedMotion();
  const group = useRef<Group>(null);
  const { geometry, material } = useMemo(() => ({
    geometry: flagGeometry(),
    // A little light of its own, so that the shapes are clear also in the shade.
    material: new MeshStandardMaterial({ map: cloths[sign], emissive: '#ffffff', emissiveMap: cloths[sign], emissiveIntensity: 0.22, roughness: 0.85, side: DoubleSide }),
  }), [sign, cloths]);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  /** From 0 to 1: how far up it has come, and how limp it hangs. */
  const moved = useRef({ up: calm ? 1 : 0, limp: limp && calm ? 1 : 0 });
  useFrame(({ clock }, delta) => {
    const at = moved.current;
    const pass = Math.min(delta, 0.1);
    at.up = calm ? 1 : Math.min(1, at.up + pass * 2.2);
    at.limp = calm ? (limp ? 1 : 0) : MathUtils.damp(at.limp, limp ? 1 : 0, 6, pass);
    shapeFlag(geometry, calm ? 0 : clock.elapsedTime, place * 1.9, at.limp);
    material.color.setScalar(1 - at.limp * 0.45);
    material.emissiveIntensity = 0.22 * (1 - at.limp * 0.7);
    const down = 1 - at.up;
    group.current!.position.y = -down * down * 1.1;
  });
  return <group ref={group}><mesh geometry={geometry} material={material} frustumCulled={false} /></group>;
}

function Line({ flags, cloths, onPress }: { flags: readonly Flag[]; cloths: Cloths; onPress: Props['onPress'] }) {
  const around = useMemo(() => frame(), []);
  useEffect(() => () => around.dispose(), [around]);
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [flags, calm, invalidate]);
  return (
    <>
      {flags.map(({ sign, limp = false, here = false }, i) => {
        const at = flagAt(i);
        return (
          <group key={i} position={[...at]}>
            {sign && <Cloth key={sign} sign={sign} limp={limp} place={i} cloths={cloths} />}
            {(!sign || here) && (
              <mesh geometry={around} position-z={here ? 0.14 : 0.02}>
                <meshStandardMaterial color={here ? YELLOW : '#f1ead8'} emissive={here ? YELLOW : '#f1ead8'} emissiveIntensity={here ? 1.1 : 0.35} roughness={0.5} />
              </mesh>
            )}
            {/* Smoked glass in an empty place, so that it is seen against anything. */}
            {!sign && (
              <mesh position={[0, -FLAG.high / 2 - 0.02, 0]}>
                <planeGeometry args={[FLAG.wide, FLAG.high]} />
                <meshBasicMaterial color="#0b161d" transparent opacity={0.45} depthWrite={false} />
              </mesh>
            )}
            <mesh visible={false} position-y={-FLAG.high / 2} onClick={press(onPress, i)}>
              <boxGeometry args={[FLAG.apart - 0.06, FLAG.high + 0.4, 0.3]} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

/** One board. One that was wrong flickers and goes out. */
function Lit({ board: { value, look }, geometry, wide }: { board: Board; geometry: BufferGeometry; wide: number }) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const number = useRef<Group>(null);
  /** Seconds since it went wrong. */
  const since = useRef(0);
  useEffect(() => {
    since.current = 0;
    invalidate();
  }, [look, value, invalidate]);
  useFrame((_, delta) => {
    if (look !== 'dark') {
      number.current!.visible = true;
      return;
    }
    since.current += Math.min(delta, 0.1);
    number.current!.visible = !calm && since.current < 0.9 && Math.floor(since.current * 11) % 2 === 0;
  });
  const colour = value === null ? '#6f838c' : look === 'set' ? '#fff3dc' : AMBER;
  return (
    <group scale={[wide, 1, 1]}>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial vertexColors roughness={0.45} metalness={0.2} />
      </mesh>
      <group ref={number} position-z={0.09} scale={[1 / wide, 1, 1]}>
        <Sign text={value === null ? '?' : String(value)} height={Math.min(0.66, wide * 0.72)} colour={colour} background="#0b1216" glow={1} />
      </group>
      {look === 'set' && (
        <mesh position={[0, -BOARD.high / 2 - 0.05, 0.05]}>
          <boxGeometry args={[0.9, 0.05, 0.05]} />
          <meshStandardMaterial color={YELLOW} emissive={YELLOW} emissiveIntensity={1.1} />
        </mesh>
      )}
    </group>
  );
}

/** The jumps between the boards, as arcs above the rail. The one that helps is written. */
function Jumps({ count, from, label }: { count: number; from: number; label: string }) {
  const arcs = useMemo(() => Array.from({ length: count - 1 }, (_, i) => {
    const [a] = boardAt(i, count);
    const [b] = boardAt(i + 1, count);
    const y = BOARD.rail + 0.12;
    return new TubeGeometry(new QuadraticBezierCurve3(new Vector3(a + 0.12, y, 0.1), new Vector3((a + b) / 2, y + 0.65, 0.1), new Vector3(b - 0.12, y, 0.1)), 20, 0.04, 6);
  }), [count]);
  useEffect(() => () => arcs.forEach((arc) => arc.dispose()), [arcs]);
  return (
    <>
      {arcs.map((arc, i) => (
        <mesh key={i} geometry={arc}>
          <meshStandardMaterial color={YELLOW} emissive={YELLOW} emissiveIntensity={i === from ? 1.2 : 0.5} />
        </mesh>
      ))}
      <Sign text={label} height={0.58} colour="#1b1202" background="#ffd27a" glow={0.6} position={[(boardAt(from, count)[0] + boardAt(from + 1, count)[0]) / 2, BOARD.rail + 0.8, 0.14]} />
    </>
  );
}

/** A bracket of flat bar under one round of the pattern. */
function Bracket({ from, to }: { from: number; to: number }) {
  const [left, top] = flagAt(from);
  const [right] = flagAt(to);
  const [a, b, y] = [left - FLAG.wide / 2 - 0.05, right + FLAG.wide / 2 + 0.05, top - FLAG.high - 0.17];
  return (
    <group position={[0, y, 0.15]}>
      {[[(a + b) / 2, 0, b - a + 0.07, 0.07], [a, 0.1, 0.07, 0.24], [b, 0.1, 0.07, 0.24]].map(([x, up, wide, high], i) => (
        <mesh key={i} position={[x!, up!, 0]}>
          <boxGeometry args={[wide!, high!, 0.06]} />
          <meshStandardMaterial color={YELLOW} emissive={YELLOW} emissiveIntensity={1} />
        </mesh>
      ))}
    </group>
  );
}

function World({ trip, view, onPress }: Omit<Props, 'label'>) {
  const flags = view.kind === 'flags' ? view.flags.length : 0;
  const boards = view.kind === 'numbers' ? view.boards.length : 0;
  const cloths = useMemo(() => Object.fromEntries(SIGNS.map((sign) => [sign, cloth(sign)])) as Cloths, []);
  useEffect(() => () => Object.values(cloths).forEach((texture) => texture.dispose()), [cloths]);
  const box = useMemo(() => casing(), []);
  useEffect(() => () => box.dispose(), [box]);
  const lines = useMemo(() => rigging(flags, boards), [flags, boards]);
  useEffect(() => () => lines.dispose(), [lines]);
  return (
    <>
      {/* A little from below, so that the town lies low and the flags fly against the mountains and the sky. */}
      <FitCamera size={across(8.3, view.kind === 'flags' ? 4.4 : 3.4)} center={[0, TOP + 3.4, 0]} around={FACES} above={-3} margin={1.02} />
      <Water />
      <Hills />
      <group rotation-y={TURN}>
        <Quay x={[-9, 9]} z={[-2.6, 1.6]} />
        <group position-y={TOP}>
          <Model make={rocks} castShadow={false} />
          <Model make={mast} />
          <mesh geometry={lines} castShadow>
            <meshStandardMaterial vertexColors roughness={0.6} metalness={0.3} />
          </mesh>
          <mesh position={[-POSTS, 6.95, 0]}>
            <sphereGeometry args={[0.13, 16, 10]} />
            <meshStandardMaterial color="#fff0cf" emissive="#ffcf8a" emissiveIntensity={1.4} roughness={0.3} />
          </mesh>
          <Glow lamps={TOP_LAMP} size={0.9} />
          {view.kind === 'flags' ? (
            <Fragment key={trip}>
              <Line flags={view.flags} cloths={cloths} onPress={onPress} />
              {view.round && <Bracket from={view.round[0]} to={view.round[1]} />}
            </Fragment>
          ) : (
            <Fragment key={trip}>
              {view.boards.map((board, i) => (
                <group key={i} position={[...boardAt(i, view.boards.length)]}>
                  <Lit board={board} geometry={box} wide={boardStep(view.boards.length) - 0.14} />
                </group>
              ))}
              {view.jumps && <Jumps count={view.boards.length} from={view.jumps.from} label={view.jumps.label} />}
            </Fragment>
          )}
        </group>
      </group>
    </>
  );
}

export function Scene({ label, ...rest }: Props) {
  const calm = useReducedMotion();
  return (
    <Stage label={label} still={calm} shadowReach={10} fallback={<Flat view={rest.view} />}>
      <World {...rest} />
    </Stage>
  );
}
