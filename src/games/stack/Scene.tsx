import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Color, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { Group, InstancedMesh } from 'three';
import { useWords } from '../../language/useLanguage';
import { CastConcrete, FitCamera, Floodlight, Hills, Model, QUAY, Sign, Stage, StillShadows, Surface, Water } from '../../three';
import type { Extra, Point } from '../../three';
import { UNMIRRORED } from '../../three/layers';
import { bar } from '../../three/shapes';
import { useReducedMotion } from '../../ui';
import type { Stack } from './drawing';
import { BOX, cube, falls, GANTRY, gantry, hold, PAINTS, rails, ship, spreader, squares, stock, table, TABLE_TOP, trolley } from './models';
import { CORNER, layerAt, loading, onDeck, standing } from './placements';
import type { Placed } from './placements';
import { countOf, edgesOf, filled, layersOf, SIDE, volumeOf } from './rules';
import type { Task } from './rules';
import { Sketch } from './Sketch';
import { around, CELL, FACES, viewOf } from './view';
import { WORDS } from './words';
import styles from './Play.module.css';

/** Seconds from the press until a container stands in its place. */
export const LOWERS = 0.8;
/** Seconds to load the ship and for it to leave, and to fill the hold. */
export const LOADS = 2.9;
export const FILLS = 1.9;
/** Seconds the game builds for, when it shows how. */
const BUILDS = 3.8;

/** More than any task has: the largest hold, and a layer on top of it. */
const MOST = 84;
const HANGS = 11.4;
const SEA_TO_HOLD = 1.55;
/** The edge of the quay, and the ship beside it. */
const EDGE = -7;
const SHIP_AT: Point = [0, 0.5, EDGE - 5.9];
const AWAY = 75;

export type Mode =
  /** What the player has built, or what is to be counted. */
  | { kind: 'stands'; stack: Stack }
  /** The ship takes so many of them. */
  | { kind: 'loads'; stack: Stack; count: number; missed: number }
  /** The layers beside each other. With `counted` their numbers come one by one. */
  | { kind: 'apart'; stack: Stack; counted: boolean; missed: number }
  /** The game builds it. */
  | { kind: 'builds'; stack: Stack }
  /** So many are put in the hold. Null shows only its edges. */
  | { kind: 'fills'; count: number | null; slowly: boolean };

interface Props {
  task: Task;
  mode: Mode;
  /** Quarter turns. */
  turn: number;
  above: boolean;
  onSquare: ((square: number) => void) | null;
  label: string;
}

/** Taken back from the ship for the second try, and set down layer by layer. */
const back = (missed: number) => ({ name: `again ${missed} `, apart: true, every: 0.06 });

function placedIn(task: Task, mode: Mode): Placed[] {
  switch (mode.kind) {
    case 'stands': return standing(mode.stack);
    case 'loads': return loading(mode.stack, mode.count, [SHIP_AT[0], SHIP_AT[1] - TABLE_TOP, SHIP_AT[2]], 0.9, mode.missed > 0 ? back(mode.missed) : {});
    case 'apart': return standing(mode.stack, back(mode.missed));
    case 'builds': return standing(mode.stack, { name: 'shown ', wait: 0.5, every: BUILDS / countOf(mode.stack) });
    case 'fills': {
      if (task.kind !== 'volume') return [];
      const edges = standing(edgesOf(task.size));
      if (mode.count === null) return edges;
      // One layer above the edge shows that there are too many.
      const count = Math.min(mode.count, volumeOf(task.size) + task.size.long * task.size.wide);
      const all = standing(filled(task.size, count));
      return all.map((one, i) => ({ ...one, delay: (i / all.length) * (mode.slowly ? BUILDS : 0.9) }));
    }
  }
}

/** Gives each container dirt and rust of its own. */
const OWN_WEAR: Extra = {
  key: ' each',
  apply: (shader) => {
    shader.vertexShader = shader.vertexShader.replace('vAt = position;', 'vAt = position + vec3(3.7, 1.3, 7.9) * float(gl_InstanceID);');
  },
};

interface Body {
  slot: number;
  from: Vector3;
  to: Vector3;
  now: Vector3;
  /** From 0 to 1 on the way, after `wait` seconds. */
  t: number;
  wait: number;
  seconds: number;
  /** How high it is lifted on the way. */
  lift: number;
  /** From 0 on the ground to 1 on the ship: it stands as the ship does, and goes with it. */
  aboardFrom: number;
  aboard: number;
  hoisted: boolean;
  leaves: boolean;
}

const UP = new Vector3(0, 1, 0);
const NONE = new Matrix4().makeScale(0, 0, 0);
const ease = (t: number): number => t * t * (3 - 2 * t);

interface YardProps {
  placed: readonly Placed[];
  turn: number;
  /** Where the crane waits, away from what is to be seen. Null is where it worked last. */
  parked: number | null;
  /** There is a crane, and a turntable. */
  crane: boolean;
  /** The ship: on its way out, at the quay, or not there at all. */
  sails: 'here' | 'leaves' | null;
  /** How many places are painted on its deck. */
  places: number;
  children?: React.ReactNode;
}

/** All the containers in one draw call, with the crane, the turntable and the ship that move them. */
function Yard({ placed, turn, parked, crane, sails, places, children }: YardProps) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);
  const mesh = useRef<InstancedMesh>(null);
  const portal = useRef<Group>(null);
  const cart = useRef<Group>(null);
  const grip = useRef<Group>(null);
  const wire = useRef<Group>(null);
  const deck = useRef<Group>(null);
  const boat = useRef<Group>(null);
  const bodies = useRef(new Map<string, Body>());
  const at = useRef({ angle: turn * (Math.PI / 2), hook: new Vector3(0, HANGS, 0), ship: 0, speed: 0, rests: 1, begun: false });
  const shape = useMemo(() => cube(), []);
  useEffect(() => () => shape.dispose(), [shape]);
  const scratch = useMemo(() => ({ matrix: new Matrix4(), turn: new Quaternion(), place: new Vector3(), size: new Vector3(1, 1, 1), hook: new Vector3() }), []);

  useEffect(() => {
    const all = bodies.current;
    const taken = new Set([...all.values()].map(({ slot }) => slot));
    const wanted = new Set<string>();
    for (const { key, at: [x, y, z], delay, aboard } of placed) {
      wanted.add(key);
      let body = all.get(key);
      if (!body) {
        let slot = 0;
        while (taken.has(slot)) slot += 1;
        taken.add(slot);
        // The first ones of a task stand there already.
        const first = !at.current.begun;
        const start = new Vector3(x, first ? y : HANGS + 0.6, z);
        body = { slot, from: start.clone(), to: start.clone(), now: start, t: first ? 1 : 0, wait: 0, seconds: LOWERS, lift: 0, aboardFrom: 0, aboard: 0, hoisted: true, leaves: false };
        all.set(key, body);
        // Colours that differ from the ones beside it, and stay with it.
        mesh.current!.setColorAt(slot, new Color(PAINTS[(slot * 3 + Math.floor(slot / 5)) % PAINTS.length]));
        mesh.current!.instanceColor!.needsUpdate = true;
      }
      if (body.to.x === x && body.to.y === y && body.to.z === z && body.t === 1 && !body.leaves) continue;
      const fresh = body.t === 0 && body.to.equals(body.now) && body.now.y > HANGS;
      body.from.copy(body.now);
      body.to.set(x, y, z);
      body.aboardFrom = body.aboard;
      body.hoisted = fresh || (body.from.x === x && body.from.z === z);
      body.lift = body.hoisted ? 0 : 5;
      body.aboard = aboard ? 1 : 0;
      body.t = 0;
      body.wait = calm ? 0 : delay;
      body.seconds = body.hoisted ? LOWERS * 0.9 : 0.85;
      body.leaves = false;
    }
    for (const [key, body] of all) {
      if (wanted.has(key) || body.leaves) continue;
      if (body.aboard > 0) {
        // It went with the ship.
        mesh.current!.setMatrixAt(body.slot, NONE);
        all.delete(key);
        continue;
      }
      body.from.copy(body.now);
      body.to.copy(body.now).setY(HANGS + 1);
      body.aboardFrom = body.aboard;
      Object.assign(body, { t: 0, wait: 0, seconds: 0.5, lift: 0, hoisted: true, leaves: true });
    }
    at.current.begun = true;
    at.current.rests = 1;
    invalidate();
  }, [placed, calm, invalidate]);

  useEffect(() => {
    // A new ship comes in from the other side.
    if (sails === 'here' && at.current.ship > 1) at.current.ship = calm ? 0 : -AWAY;
    at.current.speed = 0;
    at.current.rests = 1;
    invalidate();
  }, [sails, turn, parked, calm, invalidate]);

  useFrame((_, delta) => {
    const pass = Math.min(delta, 0.1);
    const now = at.current;
    let moves = false;

    const angle = now.angle;
    const wantedAngle = turn * (Math.PI / 2);
    now.angle = calm || Math.abs(wantedAngle - angle) < 0.002 ? wantedAngle : MathUtils.damp(angle, wantedAngle, 6, pass);
    if (now.angle !== angle) moves = true;
    if (deck.current) deck.current.rotation.y = CORNER + now.angle;

    if (sails) {
      const before = now.ship;
      if (sails === 'here') now.ship = calm || Math.abs(before) < 0.01 ? 0 : MathUtils.damp(before, 0, 2, pass);
      else if (calm) now.ship = AWAY;
      else {
        now.speed += pass;
        const gone = Math.max(0, now.speed - 1.75);
        now.ship = Math.min(AWAY, 4.5 * gone * gone);
      }
      boat.current!.position.x = SHIP_AT[0] + now.ship;
      boat.current!.visible = Math.abs(now.ship) < AWAY;
      if (now.ship !== before || (sails === 'leaves' && now.ship < AWAY)) moves = true;
    }

    const boxes = mesh.current!;
    const { matrix, turn: way, place, size, hook } = scratch;
    const [cos, sin] = [Math.cos(now.angle), Math.sin(now.angle)];
    let works: Body | null = null;
    for (const [key, body] of bodies.current) {
      if (body.t < 1) {
        moves = true;
        if (body.wait > 0) body.wait -= pass;
        else body.t = calm ? 1 : Math.min(1, body.t + pass / body.seconds);
        const s = ease(body.t);
        body.now.lerpVectors(body.from, body.to, s);
        body.now.y += body.lift * 4 * s * (1 - s);
        if (body.hoisted && body.wait <= 0 && body.t < 1 && (!works || body.t < works.t)) works = body;
        if (body.t === 1 && body.leaves) {
          boxes.setMatrixAt(body.slot, NONE);
          bodies.current.delete(key);
          continue;
        }
      }
      // What waits to be brought in is not there yet.
      if (body.wait > 0 && body.from.y > HANGS) {
        boxes.setMatrixAt(body.slot, NONE);
        continue;
      }
      const aboard = MathUtils.lerp(body.aboardFrom, body.aboard, ease(body.t));
      const { x, y, z } = body.now;
      place.set(x * cos + z * sin + aboard * now.ship, y + TABLE_TOP, z * cos - x * sin);
      way.setFromAxisAngle(UP, (CORNER + now.angle) * (1 - aboard));
      boxes.setMatrixAt(body.slot, matrix.compose(place, way, size));
    }

    if (crane) {
      if (works && parked === null) hook.set(works.now.x * cos + works.now.z * sin, works.now.y + BOX + TABLE_TOP, works.now.z * cos - works.now.x * sin);
      else hook.set(parked === null ? now.hook.x : 0, HANGS + BOX, parked ?? MathUtils.clamp(now.hook.z, -3.6, 3.6));
      const far = now.hook.distanceTo(hook);
      if (calm || far < 0.01) now.hook.copy(hook);
      else {
        moves = true;
        now.hook.set(MathUtils.damp(now.hook.x, hook.x, 16, pass), works ? hook.y : MathUtils.damp(now.hook.y, hook.y, 4, pass), MathUtils.damp(now.hook.z, hook.z, parked === null ? 16 : 5, pass));
      }
      portal.current!.position.z = now.hook.z;
      cart.current!.position.x = now.hook.x;
      grip.current!.position.set(now.hook.x, now.hook.y, now.hook.z);
      wire.current!.position.y = 0.6;
      wire.current!.scale.y = Math.max(0.1, GANTRY.high + 0.9 - now.hook.y - 0.6);
    }
    if (moves || now.rests > 0) {
      now.rests = moves ? 1 : 0;
      boxes.instanceMatrix.needsUpdate = true;
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }
  });

  return (
    <>
      <instancedMesh ref={mesh} args={[shape, undefined, MOST]} frustumCulled={false} castShadow receiveShadow layers={UNMIRRORED} onUpdate={(made) => { for (let i = 0; i < MOST; i += 1) made.setMatrixAt(i, NONE); }}>
        <Surface extra={OWN_WEAR} />
      </instancedMesh>
      {crane && (
        <>
          <group ref={portal}><Model make={gantry} /><group ref={cart}><Model make={trolley} /></group></group>
          <group ref={grip}>
            <group rotation-y={CORNER}><Model make={spreader} /></group>
            <group ref={wire}><Model make={falls} castShadow={false} /></group>
          </group>
        </>
      )}
      {sails && <group ref={boat} position={[...SHIP_AT]}><Model make={ship} />{places > 0 && <Places count={places} />}</group>}
      <group ref={deck} rotation-y={CORNER}>{children}</group>
    </>
  );
}

/** Places painted on the deck, one for each that was asked for, so that it is seen which stay empty. */
function Places({ count }: { count: number }) {
  const mesh = useRef<InstancedMesh>(null);
  const shape = useMemo(() => squares(1, 1).scale(0.9, 1, 0.9), []);
  useEffect(() => () => shape.dispose(), [shape]);
  useEffect(() => {
    const matrix = new Matrix4();
    for (let i = 0; i < count; i += 1) {
      const [x, z] = onDeck(i);
      mesh.current!.setMatrixAt(i, matrix.makeTranslation(x, 0.03, z));
    }
    mesh.current!.instanceMatrix.needsUpdate = true;
  }, [count]);
  return <instancedMesh key={count} ref={mesh} args={[shape, undefined, count]} frustumCulled={false} receiveShadow><Surface /></instancedMesh>;
}

/** The ground: the quay, with asphalt on it. */
function Ground({ edge }: { edge: number }) {
  const { block, asphalt } = useMemo(() => ({ block: bar(160, 7, 70).translate(0, -3.53, edge + 35), asphalt: bar(160, 0.06, 68).translate(0, -0.03, edge + 35.4) }), [edge]);
  useEffect(() => () => {
    block.dispose();
    asphalt.dispose();
  }, [block, asphalt]);
  return (
    <>
      <mesh geometry={block} receiveShadow><CastConcrete /></mesh>
      <mesh geometry={asphalt} receiveShadow><CastConcrete colour="#5d5e60" /></mesh>
    </>
  );
}

/** Where the player can press: each square, as high as what stands on it. */
function Presses({ heights, onSquare }: { heights: readonly number[]; onSquare: (square: number) => void }) {
  return heights.map((height, i) => {
    const high = Math.max(0.1, height * CELL);
    return (
      <mesh key={i} visible={false} position={[((i % SIDE) - 1) * CELL, high / 2, (Math.floor(i / SIDE) - 1) * CELL]} onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); onSquare(i); }}>
        <boxGeometry args={[CELL, high, CELL]} />
      </mesh>
    );
  });
}

/** The numbers of the layers, one after another, and then all of them together. */
function Counted({ stack }: { stack: Stack }) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const group = useRef<Group>(null);
  const time = useRef(0);
  const layers = layersOf(stack);
  useFrame((_, delta) => {
    if (time.current > 5) return;
    time.current = calm ? 9 : time.current + Math.min(delta, 0.1);
    group.current!.children.forEach((sign, i) => {
      sign.visible = time.current >= 0.9 + i * 1.1;
    });
    invalidate();
  });
  return (
    <group ref={group}>
      {layers.map((count, i) => {
        const [x, , z] = layerAt(i);
        return <group key={i} visible={false}><Sign text={String(count)} height={1.9} position={[x, CELL + 1.7, z - 2.6]} /></group>;
      })}
    </group>
  );
}

function World({ task, mode, turn, above, onSquare }: Omit<Props, 'label'>) {
  const t = useWords(WORDS);
  const inHold = task.kind === 'volume';
  const placed = useMemo(() => placedIn(task, mode), [task, mode]);
  const makeHold = useCallback(() => (task.kind === 'volume' ? hold(task.size.long, task.size.wide, task.size.high) : squares(1, 1)), [task]);
  const ground = inHold ? SEA_TO_HOLD : QUAY;
  const tall = useThree(({ size }) => size.width < size.height * 1.3);
  // As on a small phone while the help is shown.
  const low = useThree(({ size }) => size.height < 240 && size.width > size.height * 1.5);
  const room = above ? 'above'
    : mode.kind === 'apart' ? around(placed.map(({ at }) => at))
    : task.kind === 'build' && low ? 'buildLow'
    : task.kind === 'views' && (tall || low) ? 'viewsTall' : task.kind;
  const heights = mode.kind === 'stands' ? mode.stack.heights : null;
  return (
    <>
      <FitCamera {...viewOf(room, ground)} />
      <StillShadows version={task} />
      <Water />
      <Hills />
      <group rotation-y={(FACES * Math.PI) / 180}>
        {!inHold && (
          <group position-y={QUAY}>
            <Ground edge={EDGE} />
            <Model make={rails} />
          </group>
        )}
        {inHold && (
          <group position-y={QUAY}>
            <Ground edge={-88} />
            <Model make={stock} layers={UNMIRRORED} />
          </group>
        )}
        {/* The work lamps of the crane. */}
        <Floodlight at={[5, ground + 24, 17]} to={[0, ground + 1, 0]} strength={2100} angle={0.5} />
        <group position-y={ground}>
          <Yard
            placed={placed}
            turn={turn}
            parked={above ? 17 : mode.kind === 'apart' ? -5.6 : null}
            crane={!inHold}
            places={mode.kind === 'loads' ? Math.min(24, mode.count) : 0}
            sails={inHold ? null : mode.kind === 'loads' ? 'leaves' : 'here'}
          >
            {inHold ? <group position-y={TABLE_TOP}><Model make={makeHold} /></group> : <Model make={table} />}
            {task.kind === 'views' && (
              <>
                <Sign text={t.ground.front} height={1.05} position={[0, TABLE_TOP + 0.03, 1.5 * CELL + 0.72]} rotation-x={-Math.PI / 2} colour="#e9c25a" background={null} />
                <group rotation-y={Math.PI / 2}><Sign text={t.ground.right} height={1.05} position={[0, TABLE_TOP + 0.03, 1.5 * CELL + 0.72]} rotation-x={-Math.PI / 2} colour="#e9c25a" background={null} /></group>
              </>
            )}
            {heights && onSquare && <group position-y={TABLE_TOP}><Presses heights={heights} onSquare={onSquare} /></group>}
          </Yard>
          {mode.kind === 'apart' && mode.counted && <Counted stack={mode.stack} />}
        </group>
      </group>
    </>
  );
}

/** The stack as it is now, for the drawing that is shown without 3D. */
function nowIn(task: Task, mode: Mode): Stack {
  if (mode.kind !== 'fills') return mode.stack;
  if (task.kind !== 'volume') throw new Error('Only a hold is filled');
  return mode.count === null ? edgesOf(task.size) : filled(task.size, Math.min(mode.count, volumeOf(task.size) + task.size.long * task.size.wide));
}

/** `trip` counts the tasks, so that each begins with everything in its place. */
export function Scene({ trip, drawn, ...props }: Props & { trip: number; /** The stack as it is turned now. */ drawn: (stack: Stack) => Stack }) {
  const calm = useReducedMotion();
  const fallback = <div className={styles.plain}><Sketch stack={drawn(nowIn(props.task, props.mode))} says={props.label} /></div>;
  return (
    <Stage label={props.label} still={calm} shadowReach={15} fallback={fallback}>
      <World key={trip} {...props} />
    </Stage>
  );
}

