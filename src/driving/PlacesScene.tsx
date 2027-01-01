import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, MathUtils, Mesh, MeshBasicMaterial } from 'three';
import type { Group } from 'three';
import { Glow, Model } from '../three';
import { UNMIRRORED } from '../three/layers';
import { sealShape } from '../three/life/animals';
import { useReducedMotion } from '../ui';
import { balloon, barge, eagle, LAMP, LIGHTHOUSE, NEST, sealRock, topOf, wreck } from './models';
import type { Trip } from './trip';
import { BALLOON, SKERRIES, STACK, WRECK } from './world';

/** What there is to find in the fjord. */

export function Barge({ trip }: { trip: RefObject<Trip> }) {
  const calm = useReducedMotion();
  const place = useRef<Group>(null);
  useFrame(() => {
    const { barge: { x, z, heading }, time } = trip.current;
    place.current!.position.set(x, calm ? 0 : Math.sin(time * 0.7 + 1) * 0.04, z);
    place.current!.rotation.set(calm ? 0 : Math.sin(time * 0.8) * 0.006, heading - Math.PI / 2, 0, 'YXZ');
  });
  return <group ref={place}><Model make={barge} /></group>;
}

/** It lies on its side with the bow on the rock and the stern under water. */
export function Wreck() {
  return (
    <group position={[WRECK.x, -2.1, WRECK.z]} rotation={[0, WRECK.heading - Math.PI / 2, 0]}>
      <group rotation={[0.3, 0, 0.13, 'ZXY']}><Model make={wreck} /></group>
    </group>
  );
}

const SEAL_ROCK = SKERRIES[1]!;
/** Where they lie on the rock, which way they look, in radians, and how long they are. */
const SEALS = [
  { x: 5.6, z: 1.6, turn: 0.5, long: 2.2 }, { x: 4.6, z: -2.6, turn: -0.3, long: 1.9 }, { x: 5, z: 3.9, turn: 1.4, long: 1.6 },
  { x: 1.2, z: 1.5, turn: 2.1, long: 2.3 }, { x: 1.7, z: -5.6, turn: -1.1, long: 2 }, { x: 6.6, z: -0.6, turn: 0.1, long: 1.7 },
] as const;
/** This close they slide into the sea, and this far away they are back. */
const SHY = 17;
const BACK = 60;
const SLIDES = 1.6;

/** A seal on land is a fat banana: thick in the middle, with its head and tail up. A dry coat is light, with weak spots. */
function resting(): BufferGeometry {
  const shape = sealShape().clone();
  const at = shape.getAttribute('position');
  const coat = shape.getAttribute('color');
  const dry = new Color('#a39b8b');
  const own = new Color();
  for (let i = 0; i < at.count; i += 1) {
    const x = at.getX(i);
    const fat = 1 + 0.24 * Math.max(0, 1 - ((x + 0.02) / 0.42) ** 2);
    at.setXYZ(i, x, at.getY(i) * fat + 0.42 * Math.max(0, Math.abs(x) - 0.14) ** 1.4, at.getZ(i) * fat);
    own.setRGB(coat.getX(i), coat.getY(i), coat.getZ(i)).lerp(dry, 0.55).toArray(coat.array, i * 3);
  }
  shape.computeVertexNormals();
  return shape;
}

export function Seals({ trip }: { trip: RefObject<Trip> }) {
  const calm = useReducedMotion();
  const shape = useMemo(() => resting(), []);
  useEffect(() => () => shape.dispose(), [shape]);
  const lying = useMemo(() => {
    const ground = sealRock();
    const all = SEALS.map((seal) => ({ ...seal, y: topOf(ground, seal.x, seal.z, seal.long * 0.4) + seal.long * 0.12 }));
    ground.dispose();
    return all;
  }, []);
  const group = useRef<Group>(null);
  /** From 0, on the rock, to 1, under the sea. */
  const gone = useRef(0);
  const away = useRef(false);
  useFrame((_, delta) => {
    const { hull, level, time } = trip.current;
    // What flies high above them does not scare them.
    const far = Math.hypot(hull.x - SEAL_ROCK.x, hull.z - SEAL_ROCK.z, level.y) - SEAL_ROCK.radius;
    if (far < SHY) away.current = true;
    else if (far > BACK) away.current = false;
    gone.current = away.current ? Math.min(1.6, gone.current + Math.min(delta, 0.1) / SLIDES) : 0;
    group.current!.children.forEach((seal, i) => {
      const { x, y, z, turn } = lying[i]!;
      const t = MathUtils.smoothstep(gone.current - (i % 4) * 0.15, 0, 1);
      // Straight out from the middle of the rock, and down.
      const out = 1 + (t * 6) / Math.hypot(x, z);
      seal.position.set(x * out, y - t * t * (y + 1.2), z * out);
      const sea = Math.atan2(-z, x);
      const lifts = calm ? 0 : Math.max(0, Math.sin(time * 0.5 + i * 1.9) - 0.6) * 0.3;
      seal.rotation.set(0, MathUtils.lerp(turn, sea, Math.min(1, t * 3)), lifts * (1 - t) - t * 0.5, 'YXZ');
      seal.visible = t < 1;
    });
  });
  return (
    <group ref={group} position={[SEAL_ROCK.x, 0, SEAL_ROCK.z]}>
      {lying.map(({ long }, i) => <mesh key={i} geometry={shape} scale={long} castShadow><meshStandardMaterial vertexColors roughness={0.55} side={DoubleSide} /></mesh>)}
    </group>
  );
}

/** Metres from the rock to the eagle, and seconds it takes to go round. */
const SOARS = { wide: 19, high: STACK.top + 9, round: 17 } as const;
/** The eagle that owns the nest. It never comes near what flies there. */
export function Eagle({ trip }: { trip: RefObject<Trip> }) {
  const calm = useReducedMotion();
  const bird = useRef<Group>(null);
  useFrame(() => {
    const { time } = trip.current;
    const angle = calm ? 2 : (time / SOARS.round) * Math.PI * 2;
    // It soars, with a few beats now and then.
    const beat = calm ? 0 : Math.max(0, Math.sin(time * 0.6)) ** 4 * Math.sin(time * 7) * 0.5;
    bird.current!.position.set(STACK.x + NEST.x + Math.cos(angle) * SOARS.wide, SOARS.high + Math.sin(angle * 1.7) * 2 + beat * 0.3, STACK.z + NEST.z - Math.sin(angle) * SOARS.wide);
    bird.current!.rotation.set(-0.35, angle + Math.PI / 2, 0.04 + beat * 0.1, 'YXZ');
  });
  return <group ref={bird}><Model make={eagle} scale={1.25} /></group>;
}

/** Above the basket. */
const BURNER = 3.4;
/** The hot-air balloon. Now and then the burner lights it from inside. */
export function Balloon({ trip }: { trip: RefObject<Trip> }) {
  const calm = useReducedMotion();
  const all = useRef<Group>(null);
  const flame = useRef<Group>(null);
  useFrame(() => {
    const { time } = trip.current;
    all.current!.position.y = BALLOON.y + 0.5 + (calm ? 0 : Math.sin(time * 0.23) * 0.5);
    all.current!.rotation.y = calm ? 0 : Math.sin(time * 0.05) * 0.6;
    const burns = calm || Math.sin(time * 0.7) > 0.55;
    flame.current!.visible = burns;
    flame.current!.scale.y = calm ? 1 : 1 + Math.sin(time * 37) * 0.12;
  });
  return (
    <group ref={all} position={[BALLOON.x, BALLOON.y, BALLOON.z]}>
      <Model make={balloon} castShadow={false} />
      <group ref={flame} position={[0, BURNER, 0]}>
        <mesh position={[0, 1.1, 0]} scale={[0.32, 1.3, 0.32]}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshBasicMaterial color="#ffb861" transparent opacity={0.75} blending={AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
        <Glow lamps={BURNS} size={9} />
      </group>
    </group>
  );
}
const BURNS = [{ at: [0, 3, 0], colour: '#ff9a3c' }] as const;

const BEAM = 62;
/** Two beams of light that fade as they go out. */
function beams(): BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  for (const way of [1, -1]) {
    for (const upright of [0, 1]) {
      const edge = (far: number, side: number): number[] => {
        const wide = side * (0.45 + far * 0.055);
        return [way * far, upright * wide, (1 - upright) * wide];
      };
      const strips = [0, 0.12, 0.3, 0.6, 1].map((f) => f * BEAM);
      strips.slice(1).forEach((to, i) => {
        const from = strips[i]!;
        for (const side of [-1, 1]) {
          for (const [far, away] of [[from, 0], [to, 0], [to, 1], [from, 0], [to, 1], [from, 1]] as const) {
            positions.push(...edge(far, side * away));
            const light = away ? 0 : (1 - far / BEAM) ** 1.8 * 0.3;
            colours.push(light, light * 0.82, light * 0.5);
          }
        }
      });
    }
  }
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  made.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3));
  return made;
}

const [FOOT_X, FOOT_Y, FOOT_Z] = LIGHTHOUSE;
const AT = [FOOT_X, FOOT_Y + LAMP, FOOT_Z] as const;
const LAMPS = [{ at: AT, colour: '#ffe2a8' }];

/** The lamp in the lighthouse, once it is found. */
export function Lamp({ lit }: { lit: boolean }) {
  const calm = useReducedMotion();
  const beam = useMemo(() => {
    const mesh = new Mesh(beams(), new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
    mesh.position.set(...AT);
    // The sea does not mirror it.
    mesh.layers.set(UNMIRRORED);
    return mesh;
  }, []);
  useEffect(() => () => {
    beam.geometry.dispose();
    beam.material.dispose();
  }, [beam]);
  const turning = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!calm && turning.current) turning.current.rotation.y += Math.min(delta, 0.1) * 0.9;
  });
  if (!lit) return null;
  return (
    <>
      <Glow lamps={LAMPS} size={13} />
      <group ref={turning} position={[FOOT_X, 0, FOOT_Z]}><primitive object={beam} position={[0, AT[1], 0]} /></group>
    </>
  );
}
