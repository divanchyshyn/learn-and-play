import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, MathUtils, PlaneGeometry, PointLight, Vector3 } from 'three';
import type { Group, Points } from 'three';
import { createRng } from '../../maths';
import { CastConcrete, Floodlight, Hills, Model, Sign, Stage, StillShadows } from '../../three';
import { useReducedMotion } from '../../ui';
import { boundsOf } from './flat';
import type { P2 } from './flat';
import { board, chalked, crate, hull, painted, plate, rack, ribs, tools } from './models';
import type { Picture, Sheet } from './picture';
import { cameraFor } from './view';

/** The hull faces the evening sun from the side, so that the light strikes along the steel. */
const FACES = (-66 * Math.PI) / 180;
/** Seconds the welding takes. Then it is painted over. */
const WELDS = 1.5;

/** Puts the camera where the keys over the scene think it is. It never glides, so that they always agree. */
function Camera({ frame }: { frame: Picture['frame'] }) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  const [left, low, right, high] = frame;
  useLayoutEffect(() => {
    const own = cameraFor([left, low, right, high], aspect);
    const turn = new Vector3(0, 1, 0);
    camera.position.copy(own.position).applyAxisAngle(turn, FACES);
    camera.quaternion.setFromAxisAngle(turn, FACES).multiply(own.quaternion);
    camera.updateMatrixWorld();
    invalidate();
  }, [camera, invalidate, aspect, left, low, right, high]);
  return null;
}

interface Body {
  group: Group;
  sheet: Sheet;
  wait: number;
}

/** One plate. It is built again only when its shape, its paint or what is marked on it changes. */
function Plate({ sheet, add, calm }: { sheet: Sheet; add: (sheet: Sheet, group: Group) => () => void; calm: boolean }) {
  const group = useRef<Group>(null);
  const [covered, setCovered] = useState(false);
  const wanted = sheet.coat;
  useEffect(() => {
    if (wanted !== 'cover') return;
    const timer = setTimeout(() => setCovered(true), calm ? 0 : WELDS * 1000);
    return () => clearTimeout(timer);
  }, [wanted, calm]);
  const coat = wanted === 'cover' && !covered ? 'steel' : wanted;
  const look = JSON.stringify([sheet.shape, sheet.lines, sheet.marks]);
  const make = useCallback(() => {
    const [shape, lines, marks] = JSON.parse(look) as [Sheet['shape'], Sheet['lines'], Sheet['marks']];
    return plate({ shape, lines, marks, coat });
  }, [look, coat]);
  useLayoutEffect(() => add(sheet, group.current!), [add, sheet]);
  return <group ref={group} rotation-order="ZYX"><Model make={make} /></group>;
}

/** All the plates, and the one loop that moves them. */
function Plates({ sheets }: { sheets: readonly Sheet[] }) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);
  const bodies = useRef(new Map<string, Body>());
  const begun = useRef(false);
  const rests = useRef(1);

  const add = useCallback((sheet: Sheet, group: Group) => {
    const all = bodies.current;
    const before = all.get(sheet.key);
    if (before && before.group === group) before.sheet = sheet;
    else {
      const [x, y, z] = sheet.at;
      const fresh = begun.current && !calm;
      // A plate that comes later is brought in from in front of the hull.
      group.position.set(x, y + (fresh ? 0.5 : 0), z + (fresh ? 1.6 : 0));
      group.rotation.set(0, sheet.flip ? Math.PI : 0, sheet.turn);
      group.visible = !fresh || sheet.delay === 0;
      all.set(sheet.key, { group, sheet, wait: fresh ? sheet.delay : 0 });
    }
    rests.current = 2;
    invalidate();
    return () => {
      // Gone for good, and not only changed.
      queueMicrotask(() => {
        if (all.get(sheet.key)?.sheet === sheet && !group.parent) all.delete(sheet.key);
      });
    };
  }, [calm, invalidate]);
  useEffect(() => { begun.current = true; }, []);
  useEffect(() => {
    rests.current = 2;
    invalidate();
  }, [sheets, invalidate]);

  useFrame((_, delta) => {
    if (rests.current <= 0) return;
    const pass = Math.min(delta, 0.05);
    let moves = false;
    for (const body of bodies.current.values()) {
      const { group: { position, rotation }, sheet } = body;
      if (body.wait > 0) {
        body.wait -= pass;
        moves = true;
        if (body.wait > 0) continue;
      }
      body.group.visible = true;
      const [x, y, z] = sheet.at;
      const around = sheet.flip ? Math.PI : 0;
      // The nearest way around.
      const turn = rotation.z + MathUtils.euclideanModulo(sheet.turn - rotation.z + Math.PI, 2 * Math.PI) - Math.PI;
      const far = Math.abs(position.x - x) + Math.abs(position.y - y) + Math.abs(position.z - z) + Math.abs(rotation.y - around) + Math.abs(rotation.z - turn);
      if (calm || far < 0.004) {
        position.set(x, y, z);
        rotation.set(0, around, turn);
        continue;
      }
      moves = true;
      position.set(MathUtils.damp(position.x, x, 8, pass), MathUtils.damp(position.y, y, 8, pass), MathUtils.damp(position.z, z, z > position.z ? 14 : 7, pass));
      rotation.set(0, MathUtils.damp(rotation.y, around, 11, pass), MathUtils.damp(rotation.z, turn, 11, pass));
    }
    rests.current = moves ? 2 : rests.current - 1;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  });
  return sheets.map((sheet) => <Plate key={sheet.key} sheet={sheet} add={add} calm={calm} />);
}

const SPARKS = 130;
/** Sparks that run around the edge while it is welded, and the light of the arc. */
function Welding({ joint }: { joint: readonly P2[] | null }) {
  const invalidate = useThree((state) => state.invalidate);
  const points = useRef<Points>(null);
  const light = useRef<PointLight>(null);
  const time = useRef(0);
  const shape = useMemo(() => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(SPARKS * 3), 3)), []);
  useEffect(() => () => shape.dispose(), [shape]);
  const sparks = useMemo(() => {
    const rng = createRng('sparks');
    return Float32Array.from({ length: SPARKS * 4 }, (_, i) => (i % 4 === 0 ? (Math.floor(i / 4) / SPARKS) * WELDS * 0.92 : i % 4 === 1 ? (rng.next() - 0.5) * 2.6 : i % 4 === 2 ? 0.4 + rng.next() * 1.8 : 0.5 + rng.next() * 1.8));
  }, []);
  const lengths = useMemo(() => {
    if (!joint) return null;
    let all = 0;
    return joint.map((from, i) => {
      const to = joint[(i + 1) % joint.length]!;
      const start = all;
      all += Math.hypot(to[0] - from[0], to[1] - from[1]);
      return { from, to, start, end: all };
    });
  }, [joint]);
  useEffect(() => {
    time.current = 0;
    invalidate();
  }, [lengths, invalidate]);
  const spare = useMemo(() => ({ x: 0, y: 0 }), []);
  useFrame((_, delta) => {
    const now = time.current;
    const burns = lengths !== null && now < WELDS + 0.7;
    points.current!.visible = burns;
    if (!burns) {
      light.current!.intensity = 0;
      return;
    }
    time.current += Math.min(delta, 0.05);
    const whole = lengths.at(-1)!.end;
    const along = (at: number) => {
      const wanted = (at / (WELDS * 0.92)) * whole;
      let k = 0;
      while (k < lengths.length - 1 && lengths[k]!.end < wanted) k += 1;
      const { from, to, start, end } = lengths[k]!;
      const t = Math.min(1, (wanted - start) / (end - start));
      spare.x = from[0] + (to[0] - from[0]) * t;
      spare.y = from[1] + (to[1] - from[1]) * t;
    };
    const places = shape.getAttribute('position');
    for (let i = 0; i < SPARKS; i += 1) {
      const age = now - sparks[i * 4]!;
      if (age < 0 || age > 0.65) {
        places.setXYZ(i, 0, -50, 0);
        continue;
      }
      along(sparks[i * 4]!);
      places.setXYZ(i, spare.x + sparks[i * 4 + 1]! * age, spare.y + sparks[i * 4 + 2]! * age - 4.9 * age * age, 0.12 + sparks[i * 4 + 3]! * age);
    }
    places.needsUpdate = true;
    along(Math.min(now, WELDS * 0.92));
    light.current!.position.set(spare.x, spare.y, 0.5);
    light.current!.intensity = now < WELDS * 0.92 ? 9 + 5 * Math.sin(now * 91) : 0;
    invalidate();
  });
  return (
    <>
      <points ref={points} geometry={shape} frustumCulled={false} visible={false}>
        <pointsMaterial color="#ffcf8a" size={0.075} transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </points>
      <pointLight ref={light} color="#cfe4ff" intensity={0} distance={9} />
    </>
  );
}

/** The lit room behind the hole: brightest where its lamp hangs. */
function Room({ hole }: { hole: readonly P2[] }) {
  const shape = useMemo(() => {
    const [left, low, right, high] = boundsOf(hole);
    const made = new PlaneGeometry(right - left + 1.4, high - low + 0.9, 12, 12).translate((left + right) / 2, (low + high) / 2, -1.1);
    const places = made.getAttribute('position');
    const colours = new Float32Array(places.count * 3);
    const [dim, bright, one] = [new Color('#7a4216'), new Color('#ffc77c'), new Color()];
    for (let i = 0; i < places.count; i += 1) {
      const far = Math.hypot(places.getX(i) - left * 0.4 - right * 0.6, (places.getY(i) - high) * 0.9);
      one.copy(bright).lerp(dim, MathUtils.smoothstep(far, 0.3, (high - low) * 0.9 + 2)).toArray(colours, i * 3);
    }
    return made.setAttribute('color', new BufferAttribute(colours, 3));
  }, [hole]);
  useEffect(() => () => shape.dispose(), [shape]);
  return <mesh geometry={shape}><meshBasicMaterial vertexColors /></mesh>;
}

function World({ picture, welds }: { picture: Picture; welds: boolean }) {
  const calm = useReducedMotion();
  const { frame, hole, sheets, chalk, joint } = picture;
  // These stay the same through a task, though the picture is made again for every press.
  const still = JSON.stringify([frame, hole, picture.bare, picture.board, picture.shelves, picture.crate, picture.grid, picture.ribs]);
  const fixed = useMemo(() => {
    const [box, opening, bare, front, shelves, chest, grid, behind] = JSON.parse(still) as [Picture['frame'], Picture['hole'], Picture['bare'], Picture['board'], Picture['shelves'], Picture['crate'], Picture['grid'], Picture['ribs']];
    return {
      hole: opening,
      hull: () => hull({ frame: box, hole: opening, bare }),
      tools: () => tools(box),
      ribs: behind.length > 0 && (() => ribs(behind)),
      board: front && (() => board(front)),
      rack: shelves.length > 0 && (() => rack(shelves)),
      crate: chest && (() => crate(chest)),
      grid: grid.length > 0 && (() => painted(grid)),
    };
  }, [still]);
  const drawn = JSON.stringify(chalk.filter(({ kind }) => kind !== 'text'));
  const marks = useMemo(() => (drawn === '[]' ? null : () => chalked(JSON.parse(drawn) as Picture['chalk'])), [drawn]);
  const middle = (frame[1] + frame[3]) / 2;
  return (
    <>
      <Camera frame={frame} />
      <StillShadows version={still} />
      <Hills />
      <group rotation-y={FACES}>
        <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[160, 160]} /><CastConcrete colour="#8b8a84" /></mesh>
        <Model make={fixed.hull} />
        <Model make={fixed.tools} />
        {fixed.hole && <Room hole={fixed.hole} />}
        {fixed.ribs && <Model make={fixed.ribs} castShadow={false} />}
        {fixed.board && <Model make={fixed.board} />}
        {fixed.rack && <Model make={fixed.rack} />}
        {fixed.crate && <Model make={fixed.crate} />}
        {fixed.grid && <Model make={fixed.grid} castShadow={false} />}
        <Plates sheets={sheets} />
        {marks && <Model make={marks} castShadow={false} />}
        {chalk.map((mark, i) => mark.kind === 'text' && <Sign key={`${i} ${mark.text}`} text={mark.text} height={0.95} position={[mark.at[0], mark.at[1], mark.z]} colour="#fff6e0" background={null} glow={0.35} />)}
        {/* A work lamp on a stand beside the player. */}
        <Floodlight colour="#e9f0ff" at={[frame[2] + 3, frame[3] + 3, 11]} to={[0, middle, 0]} strength={1300} angle={0.55} />
        <Welding joint={welds && !calm ? joint : null} />
      </group>
    </>
  );
}

/** `trip` counts the tasks, so that each begins with everything in its place. */
export function Scene({ trip, label, picture, welds, fallback }: { trip: number; label: string; picture: Picture; welds: boolean; fallback: ReactNode }) {
  return (
    <Stage label={label} still shadowReach={13} fallback={fallback}>
      <World key={trip} picture={picture} welds={welds} />
    </Stage>
  );
}
