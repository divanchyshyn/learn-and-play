import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { MathUtils, PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import type { Group } from 'three';
import { Glow, Hills, Model, Sign, Stage, StillShadows, Water } from '../../three';
import { UNMIRRORED } from '../../three/layers';
import { tone } from '../../ui';
import { ChartDrawing } from './ChartDrawing';
import { buoy, desk, LAMPS, SCREEN, sight, token, wheelhouse } from './models';
import { blank, EDGE, paintChart, paintOver, sonarPicture, textureOf } from './picture';
import type { Print } from './picture';
import { placeOf, spotAt } from './rules';
import type { Mark, Spot, Task, Way, Wreck } from './rules';

/** Seconds until the boat is there, and until the sonar has drawn its picture. */
export const SAIL = 1.1;
export const SCAN = 2.1;

export interface Lowered {
  id: number;
  /** As a place on the chart. */
  at: Spot;
  /** What the sonar sees there. Null is empty sand. */
  wreck: Wreck | null;
}

export interface ChartProps {
  task: Task;
  /** Where the boat is going, as a place on the chart, and how many seconds it has. */
  boat: Spot;
  sails: number;
  /** The place the player has chosen. */
  marker: Spot | null;
  marks: readonly Mark[];
  prints: readonly Print[];
  onSpot: (spot: Spot) => void;
  compass: Readonly<Record<Way, string>>;
}
interface Props extends ChartProps {
  lowered: Lowered | null;
  /** The sonar picture is what to look at: while it comes, and when the wreck is found. */
  looks: boolean;
  calm: boolean;
  label: string;
}

/** The chart slopes so many degrees back from upright, and the player looks down at it so many. */
const BACK = 24;
const DOWN = 16.2;
/** The chart is so high above the sea. */
const HEIGHT = 6;
const [COS, SIN] = [Math.cos(MathUtils.degToRad(BACK)), Math.sin(MathUtils.degToRad(BACK))];

/** What must be in the picture: the lower edge on the desk, the width, and the height if there is room for it. */
interface Part { low: number; wide: number; high: number }
/** The chart needs so many points on the screen, so that a thumb hits one square. */
const CHART_POINTS = 352;
const LOW = -0.54;

/** Keeps the whole chart in the picture and as large as a thumb needs, and then as much as there is room for of the sonar and the sea. */
function Eye({ looks, calm }: { looks: boolean; calm: boolean }) {
  const { camera, size: { width, height }, invalidate } = useThree();
  const aspect = width / Math.max(1, height);
  const goal = useMemo(() => {
    const part: Part = looks
      ? { low: SCREEN.y - 0.3, wide: 1.03, high: 0.62 }
      : { low: LOW, wide: 1.02, high: MathUtils.clamp(height / CHART_POINTS, 1.05, 1.72) };
    const slope = Math.tan(MathUtils.degToRad((camera as PerspectiveCamera).fov / 2));
    const seen = Math.max(part.high, part.wide / aspect);
    // The sonar stays in the middle. The chart stays at the bottom.
    const up = looks ? SCREEN.y : part.low + seen / 2;
    const target = new Vector3(0, HEIGHT + up * COS, -up * SIN);
    const turn = MathUtils.degToRad(DOWN);
    const away = seen / 2 / slope;
    return { target, position: new Vector3(0, Math.sin(turn), Math.cos(turn)).multiplyScalar(away).add(target) };
  }, [looks, aspect, height, camera]);
  const at = useRef<Vector3 | null>(null);
  const arrived = useRef(false);
  useEffect(() => {
    arrived.current = false;
    invalidate();
  }, [goal, invalidate]);
  useFrame((_, delta) => {
    if (arrived.current) return;
    if (at.current === null || calm) {
      camera.position.copy(goal.position);
      (at.current ??= new Vector3()).copy(goal.target);
      arrived.current = true;
    } else {
      const part = 1 - Math.exp(-5 * Math.min(delta, 0.5));
      camera.position.lerp(goal.position, part);
      at.current.lerp(goal.target, part);
      arrived.current = camera.position.distanceTo(goal.position) < 0.0005;
      invalidate();
    }
    camera.lookAt(at.current);
  });
  return null;
}

/** A picture that is painted again when `paint` changes, and when the font has come. */
function usePainting(paint: (context: CanvasRenderingContext2D) => void) {
  const invalidate = useThree((state) => state.invalidate);
  const [{ context, texture }] = useState(() => {
    const [canvas, made] = blank();
    return { context: made, texture: textureOf(canvas) };
  });
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => {
    let shown = true;
    const draw = () => {
      paint(context);
      texture.needsUpdate = true;
      invalidate();
    };
    draw();
    void document.fonts?.load(`700 40px 'Lexend Variable'`, 'NØSV0').then(() => shown && draw());
    return () => {
      shown = false;
    };
  }, [paint, context, texture, invalidate]);
  return texture;
}

/** From a place on the chart to metres on the desk. */
const metres = (size: number, at: number): number => (at / size - 0.5) * (1 - 2 * EDGE);

/** The boat glides to where it is going, with the bow first. */
function Boat({ size, at, sails, calm }: { size: number; at: Spot; sails: number; calm: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const group = useRef<Group>(null);
  const way = useRef({ fromX: at.x, fromY: at.y, x: at.x, y: at.y, since: 1, turn: 0.5, heading: 0.5 });
  useEffect(() => {
    const now = way.current;
    if (now.x === at.x && now.y === at.y) return;
    [now.fromX, now.fromY, now.since] = [now.x, now.y, 0];
    now.heading = Math.atan2(at.y - now.y, at.x - now.x);
    invalidate();
  }, [at.x, at.y, invalidate]);
  useFrame((_, delta) => {
    const now = way.current;
    const step = Math.min(delta, 0.5);
    if (now.since < 1) {
      now.since = calm ? 1 : Math.min(1, now.since + step / Math.max(0.05, sails));
      const part = now.since * now.since * (3 - 2 * now.since);
      now.x = now.fromX + (at.x - now.fromX) * part;
      now.y = now.fromY + (at.y - now.fromY) * part;
      invalidate();
    }
    const off = Math.atan2(Math.sin(now.heading - now.turn), Math.cos(now.heading - now.turn));
    if (Math.abs(off) > 0.002) {
      now.turn += calm ? off : off * (1 - Math.exp(-9 * step));
      invalidate();
    }
    group.current!.position.set(metres(size, now.x), metres(size, now.y), 0.002);
    group.current!.rotation.z = now.turn;
  });
  return (
    <group ref={group} scale={(0.86 * (1 - 2 * EDGE)) / size}>
      <Model make={token} layers={UNMIRRORED} castShadow={false} />
    </group>
  );
}

const SCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
/** The newest line comes in at the top, and pushes the others down. */
const SCREEN_FRAGMENT = /* glsl */ `
uniform sampler2D uPicture;
uniform float uDrawn;
varying vec2 vUv;
void main() {
  float y = vUv.y - (1.0 - uDrawn);
  vec3 idle = vec3(0.012, 0.008, 0.005) + vec3(0.05, 0.028, 0.008) * step(0.975, max(fract(vUv.x * 8.0), fract(vUv.y * 4.0)));
  vec3 colour = uDrawn > 0.0 && y >= 0.0 ? texture2D(uPicture, vec2(vUv.x, y)).rgb * 1.25 : idle;
  float busy = step(0.001, uDrawn) * step(uDrawn, 0.999);
  colour += vec3(1.0, 0.7, 0.3) * busy * smoothstep(0.985, 1.0, vUv.y);
  // The glass is a little darker towards its corners.
  vec2 off = vUv - 0.5;
  colour *= 1.0 - 0.9 * dot(off, off);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;

/** The screen of the sonar: line by line, as the boat passes over. */
function SonarScreen({ lowered, calm }: { lowered: Lowered | null; calm: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const since = useRef(-SAIL);
  const material = useMemo(() => new ShaderMaterial({ vertexShader: SCREEN_VERTEX, fragmentShader: SCREEN_FRAGMENT, uniforms: { uPicture: { value: null }, uDrawn: { value: 0 } } }), []);
  useEffect(() => () => material.dispose(), [material]);
  const [id, wreck] = [lowered?.id ?? null, lowered?.wreck ?? null];
  useEffect(() => {
    if (id === null) return;
    const texture = textureOf(sonarPicture(wreck));
    material.uniforms.uPicture!.value = texture;
    since.current = calm ? SCAN : -SAIL;
    invalidate();
    return () => {
      material.uniforms.uDrawn!.value = 0;
      // Before it is freed. A screen that still holds it would send it to the graphics chip again, for good.
      material.uniforms.uPicture!.value = null;
      texture.dispose();
      invalidate();
    };
  }, [id, wreck, calm, material, invalidate]);
  useFrame((_, delta) => {
    if (id === null) return;
    const before = since.current;
    if (before < SCAN) {
      since.current = Math.min(SCAN, before + Math.min(delta, 0.5));
      invalidate();
    }
    material.uniforms.uDrawn!.value = Math.max(0, since.current / SCAN);
  });
  return (
    <mesh position={[0, SCREEN.y, 0.032]} material={material} layers={UNMIRRORED}>
      <planeGeometry args={[SCREEN.wide, SCREEN.high]} />
    </mesh>
  );
}

const SWITCH_LAMPS = LAMPS.map((at, i) => ({ at, colour: i === 3 ? '#ff6a4a' : '#8dffa0' }));

function Desk({ task, boat, sails, marker, marks, prints, onSpot, compass, lowered, calm }: Omit<Props, 'label' | 'looks'>) {
  const { kind, size, pings } = task;
  const cell = (1 - 2 * EDGE) / size;
  const chart = usePainting(useMemo(() => (context) => paintChart(context, size, kind, compass), [size, kind, compass]));
  const over = usePainting(useMemo(
    () => (context) => paintOver(context, size, kind, marks, prints, kind === 'steps' ? task.boat : null),
    [size, kind, marks, prints, task],
  ));
  const press = (event: ThreeEvent<MouseEvent>) => {
    if (!event.uv) return;
    const spot = spotAt(task, { x: ((event.uv.x - EDGE) / (1 - 2 * EDGE)) * size, y: ((event.uv.y - EDGE) / (1 - 2 * EDGE)) * size });
    if (spot) onSpot(spot);
  };
  const chosen = marker && placeOf(kind, marker);
  return (
    <group position={[0, HEIGHT, 0]} rotation-x={MathUtils.degToRad(-BACK)}>
      <Model make={desk} layers={UNMIRRORED} castShadow={false} />
      <mesh position-z={0.001} onClick={press}>
        <planeGeometry args={[1, 1]} />
        {/* A lamp over the desk lights it evenly, whatever the sun does. */}
        <meshStandardMaterial map={chart} roughness={0.85} color="#d8d2c8" emissive="#fff4e2" emissiveMap={chart} emissiveIntensity={0.6} />
      </mesh>
      <mesh position-z={0.0022} layers={UNMIRRORED}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={over} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {pings.map(({ at, away }) => {
        const place = placeOf(kind, at);
        return (
          <group key={`${at.x} ${at.y}`} position={[metres(size, place.x), metres(size, place.y), 0.002]} scale={cell}>
            <Model make={buoy} layers={UNMIRRORED} castShadow={false} />
            <Sign text={String(away)} background={null} height={0.86} position-z={0.105} colour="#14202a" glow={0.25} layers={UNMIRRORED} />
          </group>
        );
      })}
      <Boat size={size} at={boat} sails={sails} calm={calm} />
      {chosen && (
        <group position={[metres(size, chosen.x), metres(size, chosen.y), 0.006]} scale={cell * (kind === 'axes' ? 0.8 : 1.02)}>
          <Model make={sight} layers={UNMIRRORED} castShadow={false} />
        </group>
      )}
      <SonarScreen lowered={lowered} calm={calm} />
      <Glow lamps={SWITCH_LAMPS} size={0.05} />
      <pointLight position={[0.15, 0.95, 1.1]} color="#ffdcae" intensity={1.5} decay={2} distance={4} />
    </group>
  );
}

export function Scene({ label, looks, ...rest }: Props) {
  const { lowered, calm } = rest;
  /** The last one that the boat has come to. */
  const [there, setThere] = useState<number | null>(null);
  const id = lowered?.id ?? null;
  const arrive = useEffectEvent(() => {
    setThere(id);
    // The ping, and its echo from below.
    tone({ frequency: 1480, duration: 0.5, volume: 0.05 });
    tone({ frequency: 1480, delay: 0.75, duration: 0.5, volume: 0.02 });
  });
  useEffect(() => {
    if (id === null) return;
    const timer = setTimeout(() => arrive(), calm ? 0 : SAIL * 1000);
    return () => clearTimeout(timer);
  }, [id, calm]);
  return (
    <Stage label={label} still={calm} shadowReach={10} fallback={<ChartDrawing {...rest} />}>
      <Eye looks={looks && there === id && id !== null} calm={calm} />
      <StillShadows />
      <Hills />
      <Water />
      <Model make={wheelhouse} position={[0, HEIGHT, 0]} layers={UNMIRRORED} />
      <Desk {...rest} />
    </Stage>
  );
}
