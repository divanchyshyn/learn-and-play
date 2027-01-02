import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Plane, Vector3 } from 'three';
import type { FogExp2, Group } from 'three';
import { FitCamera, Hills, lampMast, look, Model, mooring, Quay, QUAY, Stage, StillShadows, Water } from '../../three';
import { air, setAir } from '../../three/air';
import { useReducedMotion } from '../../ui';
import { ClockFace } from './ClockFace';
import { angleOfHour, angleOfMinute } from './face';
import type { Face } from './face';
import { ARM, barrierArm, barrierPost, car, clockPost, DECK, FACE, faceTexture, fence, ferry, flat, hourHand, HUB, linkspan, LINK, minuteHand, paintFace, pin } from './models';
import { ofDay, onDial } from './rules';
import styles from './Play.module.css';

/** What the ferry does. `docked` lies at the quay, `away` goes or has gone without anybody, `leaves` takes the car along, and `shown` does so when the hands are there. */
export type Ferry = 'docked' | 'away' | 'leaves' | 'shown';

export interface SceneProps {
  /** Minutes since midnight that the hands are to show. */
  time: number;
  /** Seconds the hands take to get there, or 0 for at once. */
  sweep: number;
  ferry: Ferry;
  /** Which way the ferry goes when it goes without the player: early is to the left. */
  side: -1 | 1;
  /** What helps on the face. */
  face: Face | null;
  /** The board hangs over the top of the picture, so the quay is seen a little lower. */
  board: boolean;
  /** The finger on the face, as a minute from 0 to 60. Null when the hands cannot be turned. */
  onPull: ((minute: number, first: boolean) => void) | null;
}

/** The picture looks so that the evening sun comes from the left, onto the clock. */
const FACES = -68;
const TURNED = (FACES * Math.PI) / 180;
const CLOCK: readonly [number, number, number] = [-2, QUAY, 0.5];
const EDGE = -2;
/** The ramp end of the ferry, and how it is turned. */
const BERTH: readonly [number, number, number] = [3.4, 0, EDGE - LINK];
const HEADING = -0.26;
const SIN = Math.sin(HEADING);
const COS = Math.cos(HEADING);
const FAR = 44;
/** Where the first car waits, and where it stands aboard. */
const LANE = 3.4;
const WAITS = 1.4;
const ABOARD = 5.5;

const ease = (t: number): number => {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
};

const EMPTY: Face = {};

/** The face of the station clock, painted again when what helps on it changes. */
function Dial({ face }: { face: Face }) {
  const invalidate = useThree((state) => state.invalidate);
  const { canvas, texture } = useMemo(() => faceTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => {
    let shown = true;
    const draw = () => {
      if (!shown) return;
      paintFace(canvas, face);
      texture.needsUpdate = true;
      invalidate();
    };
    draw();
    void document.fonts?.load("700 100px 'Lexend Variable'").then(draw);
    return () => {
      shown = false;
    };
  }, [face, canvas, texture, invalidate]);
  return (
    <mesh position-z={0.15} receiveShadow>
      <circleGeometry args={[FACE, 72]} />
      {/* Lit from within a little, as station clocks are, so that it is read at any hour. */}
      <meshStandardMaterial map={texture} roughness={0.35} emissive="#ffffff" emissiveMap={texture} emissiveIntensity={0.3} />
    </mesh>
  );
}

/** Where on the face the finger points, as a minute. Null when it does not meet the face. */
function usePull(group: React.RefObject<Group | null>, onPull: SceneProps['onPull']) {
  const held = useRef(false);
  const scratch = useMemo(() => ({ plane: new Plane(), normal: new Vector3(), middle: new Vector3(), at: new Vector3() }), []);
  const minuteOf = (event: ThreeEvent<PointerEvent>): number | null => {
    const clock = group.current!;
    const { plane, normal, middle, at } = scratch;
    clock.updateWorldMatrix(true, false);
    normal.set(0, 0, 1).transformDirection(clock.matrixWorld);
    middle.set(0, 0, 0.17).applyMatrix4(clock.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(normal, middle);
    if (!event.ray.intersectPlane(plane, at)) return null;
    clock.worldToLocal(at);
    return ((Math.atan2(at.x, at.y) / (Math.PI * 2)) * 60 + 60) % 60;
  };
  const pull = (event: ThreeEvent<PointerEvent>, first: boolean) => {
    if (!onPull) return;
    const minute = minuteOf(event);
    if (minute !== null) onPull(minute, first);
  };
  return {
    onPointerDown: (event: ThreeEvent<PointerEvent>) => {
      if (!onPull) return;
      event.stopPropagation();
      (event.target as Element).setPointerCapture(event.pointerId);
      held.current = true;
      pull(event, true);
    },
    onPointerMove: (event: ThreeEvent<PointerEvent>) => {
      if (held.current) pull(event, false);
    },
    onPointerUp: () => {
      held.current = false;
    },
    onLostPointerCapture: () => {
      held.current = false;
    },
  };
}

/** The station clock. `shown` holds the minutes that the hands show now, for the light to follow. */
function Clock({ time, sweep, face, onPull, shown }: Pick<SceneProps, 'time' | 'sweep' | 'face' | 'onPull'> & { shown: { current: number } }) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const group = useRef<Group>(null);
  const hour = useRef<Group>(null);
  const minute = useRef<Group>(null);
  const way = useRef({ from: time, to: time, t: 1 });
  const shapes = useMemo(() => {
    const [short, long] = [hourHand(), minuteHand()];
    return { short, long, shortShade: flat(short), longShade: flat(long), pin: pin() };
  }, []);
  useEffect(() => () => Object.values(shapes).forEach((shape) => shape.dispose()), [shapes]);
  const handlers = usePull(group, onPull);

  useEffect(() => {
    way.current = { from: shown.current, to: time, t: 0 };
    invalidate();
  }, [time, shown, invalidate]);
  useFrame((_, delta) => {
    const move = way.current;
    if (move.t < 1) {
      move.t = calm ? 1 : Math.min(1, move.t + Math.min(delta, 0.1) / (sweep > 0 ? sweep : 0.22));
      shown.current = move.from + (move.to - move.from) * (sweep > 0 ? ease(move.t) : move.t);
      invalidate();
    }
    const now = shown.current;
    // Clockwise on the face is the negative way round z.
    minute.current!.rotation.z = -angleOfMinute(ofDay(now) % 60);
    hour.current!.rotation.z = -angleOfHour(onDial(now));
  });

  return (
    <group ref={group} position={[CLOCK[0], CLOCK[1] + HUB, CLOCK[2]]}>
      <group position={[0, -HUB, 0]}><Model make={clockPost} /></group>
      <Dial face={face ?? EMPTY} />
      <group ref={hour}>
        <mesh geometry={shapes.shortShade} position={[0.045, -0.05, 0.155]}><meshBasicMaterial color="#101418" transparent opacity={0.22} depthWrite={false} /></mesh>
        <mesh geometry={shapes.short} position-z={0.19}><meshStandardMaterial vertexColors roughness={0.4} metalness={0.3} /></mesh>
      </group>
      <group ref={minute}>
        <mesh geometry={shapes.longShade} position={[0.07, -0.08, 0.158]}><meshBasicMaterial color="#101418" transparent opacity={0.2} depthWrite={false} /></mesh>
        <mesh geometry={shapes.long} position-z={0.23}><meshStandardMaterial vertexColors roughness={0.4} metalness={0.3} /></mesh>
      </group>
      <mesh geometry={shapes.pin} position-z={0.25}><meshStandardMaterial vertexColors roughness={0.3} metalness={0.9} /></mesh>
      {/* The glass of the clock takes the finger, a little wider than the face. */}
      <mesh visible={false} position-z={0.3} {...handlers}>
        <circleGeometry args={[FACE + 0.25, 24]} />
      </mesh>
    </group>
  );
}

/** The ferry, its ramp end at the quay, with the barrier and the cars that wait. */
function Crossing({ ferry: state, side }: Pick<SceneProps, 'ferry' | 'side'>) {
  const calm = useReducedMotion();
  const invalidate = useThree((three) => three.invalidate);
  const gl = useThree((three) => three.gl);
  const boat = useRef<Group>(null);
  const arm = useRef<Group>(null);
  const first = useRef<Group>(null);
  const at = useRef({ state: 'docked' as Ferry, t: 0, from: 0, p: 0, b: 0, c: 0, side: 1, done: false });
  const red = useCallback(() => car('#8c2a22'), []);
  const grey = useCallback(() => car('#6f7f88'), []);
  const green = useCallback(() => car('#3d5c48'), []);

  useEffect(() => {
    const now = at.current;
    if (now.state !== state) {
      now.state = state;
      now.t = 0;
      now.from = now.p;
      now.done = false;
    }
    if (state === 'away' || now.p === 0) now.side = side;
    invalidate();
  }, [state, side, invalidate]);

  useFrame((_, delta) => {
    const now = at.current;
    if (now.done) return;
    now.t += calm ? 60 : Math.min(delta, 0.1);
    let { t } = now;
    if (now.state === 'away') {
      now.p = now.from + (1 - now.from) * ease(t / 1.3);
      now.done = t >= 1.3;
    } else if (now.state !== 'docked') {
      // The hands are turned first.
      if (now.state === 'shown') t -= calm ? 0 : 4.5;
      // One that has gone comes back for the car.
      if (now.from > 0.5 && t >= 0) {
        now.p = now.from * (1 - ease(t));
        t -= 1;
      }
      if (t >= 0) {
        now.b = ease(t / 0.6);
        now.c = ease((t - 0.35) / 1.1);
        if (t > 1.45) now.p = ease((t - 1.45) / 1.8);
        now.done = t >= 3.3;
      }
    } else now.done = true;

    const along = now.p * FAR;
    const dx = -SIN * along + now.side * now.p * 12;
    const dz = -COS * along;
    boat.current!.position.set(BERTH[0] + dx, BERTH[1], BERTH[2] + dz);
    arm.current!.rotation.z = now.b * 1.35;
    // Down the ramp to a place on the car deck, and then it goes with the ferry.
    const aboard = now.c >= 1 ? 1 : 0;
    const toX = BERTH[0] - SIN * ABOARD;
    const toZ = BERTH[2] - COS * ABOARD;
    first.current!.position.set(LANE + (toX - LANE) * now.c + aboard * dx, DECK, WAITS + (toZ - WAITS) * now.c + aboard * dz);
    first.current!.rotation.y = HEADING * now.c;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  });

  return (
    <>
      <group ref={boat} position={[...BERTH]} rotation-y={HEADING}><Model make={ferry} /></group>
      <group position={[LANE, QUAY, EDGE]}><Model make={linkspan} /></group>
      <group position={[LANE - 2.5, QUAY, EDGE + 1]}>
        <Model make={barrierPost} />
        <group ref={arm} position-y={ARM}><Model make={barrierArm} /></group>
      </group>
      <group ref={first} position={[LANE, DECK, WAITS]}><Model make={red} /></group>
      <Model make={grey} position={[LANE, DECK, WAITS + 4.6]} />
      <Model make={green} position={[LANE, DECK, WAITS + 9.2]} />
    </>
  );
}

/** The light of the day, hour by hour. At five in the afternoon it is the evening sun of every scene. */
interface Light { hour: number; zenith: Color; horizon: Color; haze: Color; sun: Color; cloudLight: Color; cloudDark: Color; strength: number; sky: number }
const lightAt = (hour: number, zenith: string, horizon: string, haze: string, sun: string, cloudLight: string, cloudDark: string, strength: number, sky: number): Light =>
  ({ hour, zenith: new Color(zenith), horizon: new Color(horizon), haze: new Color(haze), sun: new Color(sun), cloudLight: new Color(cloudLight), cloudDark: new Color(cloudDark), strength, sky });
const NIGHT = ['#14203a', '#3f4566', '#2c3350', '#8f9ccc', '#5a5a7a', '#161c30', 1.2, 0.55] as const;
const EVENING = [look.sky.zenith, look.sky.horizon, look.haze.colour, look.sun.colour, look.sky.cloudLight, look.sky.cloudDark, look.sun.strength, look.skyLight] as const;
const DAYLIGHT: readonly Light[] = [
  lightAt(0, ...NIGHT),
  lightAt(5, ...NIGHT),
  lightAt(7.5, '#5a86ba', '#f6cdbb', '#b7afba', '#ffc6a4', '#ffd9cc', '#8a8aa4', 3.6, 0.95),
  lightAt(12, '#2a6cc4', '#c4e0f2', '#b3c7d6', '#fff6e8', '#ffffff', '#9fb0c4', 4.8, 1.35),
  lightAt(17, ...EVENING),
  lightAt(19, '#33487c', '#e8966e', '#85788c', '#ff9458', '#f0a083', '#47486a', 3, 0.85),
  lightAt(21.5, ...NIGHT),
  lightAt(24, ...NIGHT),
];

/** The sky and the sun follow the clock. Everything is put back when the quay is left. */
function Daylight({ shown }: { shown: { current: number } }) {
  const scene = useThree((state) => state.scene);
  const last = useRef(-1);
  useLayoutEffect(() => () => {
    setAir('clear', 'clear', 1);
    scene.environmentIntensity = 1;
  }, [scene]);
  useFrame(() => {
    const hour = ofDay(shown.current) / 60;
    if (Math.abs(hour - last.current) < 0.01) return;
    let i = 1;
    while (i < DAYLIGHT.length - 1 && DAYLIGHT[i]!.hour < hour) i += 1;
    const a = DAYLIGHT[i - 1]!;
    const b = DAYLIGHT[i]!;
    const t = (hour - a.hour) / (b.hour - a.hour);
    const { now } = air;
    now.zenith.lerpColors(a.zenith, b.zenith, t);
    now.horizon.lerpColors(a.horizon, b.horizon, t);
    now.haze.lerpColors(a.haze, b.haze, t);
    now.sun.lerpColors(a.sun, b.sun, t);
    now.cloudLight.lerpColors(a.cloudLight, b.cloudLight, t);
    now.cloudDark.lerpColors(a.cloudDark, b.cloudDark, t);
    now.strength = a.strength + (b.strength - a.strength) * t;
    air.version += 1;
    (scene.fog as FogExp2 | null)?.color.copy(now.haze);
    scene.environmentIntensity = a.sky + (b.sky - a.sky) * t;
    // The first picture may come before the sky is there.
    last.current = scene.fog ? hour : -1;
  });
  return null;
}

function World({ time, sweep, ferry: state, side, face, board, onPull }: SceneProps) {
  const shown = useRef(time);
  const rails = useCallback(() => fence([[[-14, 0, 0], [0.6, 0, 0]], [[6.2, 0, 0], [20, 0, 0]]]), []);
  // The box is seen cornerwise, which makes it deeper than it is: the margin under 1 takes that back.
  // Upright on a phone there is less room to the sides: the clock comes first, and the ferry is seen in part.
  const upright = useThree(({ size }) => size.width < size.height * 1.1);
  const sin = Math.sin(TURNED);
  const cos = Math.cos(TURNED);
  const wide = upright ? 5.8 : 8.8;
  // In the world, where the whole quay is turned.
  const [x, y, z] = [upright ? -1.4 : -0.15, board ? 5.45 : 4.9, -0.5];
  return (
    <>
      <FitCamera size={[wide * Math.abs(cos) + Math.abs(sin), board ? 6.3 : 5.7, wide * Math.abs(sin) + Math.abs(cos)]} center={[x * cos + z * sin, y, z * cos - x * sin]} around={FACES + 3} above={7} margin={0.9} />
      <Daylight shown={shown} />
      <StillShadows />
      <Water />
      <Hills />
      <group rotation-y={TURNED}>
        <Quay x={[-22, 24]} z={[EDGE, 24]} />
        <group position={[0, QUAY, EDGE + 0.15]}><Model make={rails} /></group>
        <Model make={lampMast} position={[-8, QUAY, EDGE + 0.9]} />
        <Model make={mooring} position={[0.4, QUAY, EDGE + 0.4]} />
        <Crossing ferry={state} side={side} />
        <Clock time={time} sweep={sweep} face={face} onPull={onPull} shown={shown} />
      </group>
    </>
  );
}

/** The clock by itself, for a device that cannot draw 3D. */
function Flat({ time, face, onPull }: Pick<SceneProps, 'time' | 'face' | 'onPull'>) {
  const pull = (event: React.PointerEvent<SVGSVGElement>, first: boolean) => {
    if (!onPull) return;
    const box = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2];
    onPull(((Math.atan2(x, -y) / (Math.PI * 2)) * 60 + 60) % 60, first);
  };
  return (
    <svg
      className={styles.plain}
      viewBox="-100 -100 200 200"
      aria-hidden="true"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pull(event, true);
      }}
      onPointerMove={(event) => event.buttons > 0 && pull(event, false)}
    >
      <ClockFace face={{ ...face, hour: onDial(time), minute: ofDay(time) % 60 }} radius={94} />
    </svg>
  );
}

/** `trip` counts the tasks, so that each begins with the ferry at the quay. */
export function Scene({ trip, label, ...props }: SceneProps & { trip: number; label: string }) {
  const calm = useReducedMotion();
  return (
    <Stage label={label} still={calm} shadowReach={14} fallback={<Flat time={props.time} face={props.face} onPull={props.onPull} />}>
      <World key={trip} {...props} />
    </Stage>
  );
}
