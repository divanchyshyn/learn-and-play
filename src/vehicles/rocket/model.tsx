import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Group, InstancedMesh } from 'three';
import { AdditiveBlending, Color, DataTexture, DoubleSide, LatheGeometry, LinearFilter, MathUtils, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector2, Vector3 } from 'three';
import { createRng } from '../../maths/random';
import { onSlip, slipHeight, slipTilt, BUILD_AT } from '../../three/harbour/places';
import { Model } from '../../three/Model';
import type { VehicleModel } from '../contract';
import { Painted } from '../repaint';
import type { Trip } from '../../driving/trip';
import { airAt, wayUp } from '../../driving/space';
import { SPACE } from '../../driving/world';
import { drive, glows } from './fly';
import { CLOUDS, flameAt, flight } from './flight';
import {
  barge, body, capsule, CAPSULE_TOPS, computer, COMPUTER_TOPS, cradle, DECK, engine, ENGINE_TOPS, FIN_TOPS, fins, fuel, FUEL_TOPS, hatch, HATCH_TOP, LEG_TOPS, legs, LIGHT_TOPS, LIGHTS,
  lights, nose, NOSE_TOP, NOZZLE, oxygen, OXYGEN_TOPS, parachute, PARACHUTE_TOP, PIPE_TOPS, pipes, SEAT_TOPS, seats, THRUSTER_TOPS, thrusters,
  white,
} from './parts';

const SECONDS = 30;
const FORWARD = new Vector3(0, 0, 1);
const PUFFS = 260;

function Body({ colour }: { colour?: string }) {
  return <Painted make={body} from={white.colour} to={colour} />;
}

/** From the outside in: how wide, how long, and how bright. */
const FLAME = [
  { wide: 0.5, long: 6, colour: '#ff7a1c', opacity: 0.28 },
  { wide: 0.36, long: 4.2, colour: '#ffb347', opacity: 0.45 },
  { wide: 0.2, long: 2.4, colour: '#fff3d6', opacity: 0.85 },
] as const;

/** `spread` is how far it spreads, which is more the thinner the air is. */
function Flame({ power, size = 1, spread, above = 0 }: { power: () => number; size?: number; spread?: () => number; /** Drawn after what has a lower number. */ above?: number }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    const much = power();
    const flicker = 1 + 0.07 * Math.sin(clock.elapsedTime * 61) + 0.05 * Math.sin(clock.elapsedTime * 97);
    group.current!.visible = much > 0.01;
    const wide = (0.6 + 0.4 * much) * (spread?.() ?? 1);
    group.current!.scale.set(wide, Math.max(0.01, much * flicker), wide);
  });
  return (
    <group ref={group} position={[0, NOZZLE + 0.1, 0]}>
      <group scale={[1, size, 1]}>
      {FLAME.map(({ wide, long, colour, opacity }) => (
        // A long drop, with its thick end in the nozzle.
        <mesh key={colour} renderOrder={above} position={[0, -long * 0.32, 0]} scale={[wide, long * 0.68, wide]}>
          <sphereGeometry args={[1, 16, 12, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.68]} />
          <meshBasicMaterial color={colour} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      </group>
    </group>
  );
}

/** One soft, uneven puff: many small round ones on top of each other, fading out before the edge. */
function puffTexture(): DataTexture {
  const size = 64;
  const rng = createRng(3);
  const lumps = Array.from({ length: 26 }, () => {
    const [angle, far] = [rng.next() * Math.PI * 2, Math.sqrt(rng.next()) * 0.56];
    return { x: Math.cos(angle) * far, y: Math.sin(angle) * far, r: 0.14 + rng.next() * 0.2, light: 0.72 + rng.next() * 0.28 };
  });
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    const [x, y] = [((i % size) / (size - 1)) * 2 - 1, (Math.floor(i / size) / (size - 1)) * 2 - 1];
    let [thick, bright] = [0, 0];
    for (const lump of lumps) {
      const much = Math.exp(-((x - lump.x) ** 2 + (y - lump.y) ** 2) / (lump.r * lump.r));
      thick += much;
      // Lit from above.
      bright += much * lump.light * (0.88 + 0.35 * (y - lump.y));
    }
    const edge = Math.max(0, 1 - (x * x + y * y)) ** 0.7;
    const shade = Math.min(255, (255 * bright) / Math.max(thick, 0.001));
    data.set([shade, shade, shade, 255 * edge * (1 - Math.exp(-thick * 0.9))], i * 4);
  }
  const texture = new DataTexture(data, size, size);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Steam that rolls out over the ground. It stays there when the rocket goes up. */
function Clouds({ time }: { time: () => number }) {
  const mesh = useRef<InstancedMesh>(null);
  const puffs = useMemo(() => {
    const rng = createRng(9);
    return Array.from({ length: PUFFS }, (_, i) => {
      const { from, to } = CLOUDS[i % 3 === 0 ? 1 : 0]!;
      const born = from + rng.next() * (to - from);
      return { rising: i % 3 !== 0, born, life: Math.min(0.995 - born, 0.1 + rng.next() * 0.1), angle: rng.next() * Math.PI * 2, far: 1.5 + rng.next() * 8.5, size: 1.3 + rng.next() * 1.9, turn: rng.next() * 6 };
    });
  }, []);
  const texture = useMemo(() => puffTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  const tools = useMemo(() => ({ inverse: new Matrix4(), one: new Matrix4(), rocket: new Vector3(), place: new Vector3(), size: new Vector3(), flat: new Quaternion(), roll: new Quaternion(), shade: new Color() }), []);
  useFrame(({ camera }) => {
    const { inverse, one, rocket, place, size, flat, roll, shade } = tools;
    const parent = mesh.current!.parent!;
    parent.updateWorldMatrix(true, false);
    inverse.copy(parent.matrixWorld).invert();
    rocket.setFromMatrixPosition(parent.matrixWorld);
    const now = time();
    puffs.forEach(({ rising, born, life, angle, far, size: big, turn }, i) => {
      const age = (now - born) / life;
      const s = age > 0 && age < 1 ? big * (0.35 + age ** 0.5) * (1 - age ** 4) : 0;
      const r = far * Math.max(0, age) ** 0.45;
      const [x, y, z] = rising ? [onSlip.position[0], slipHeight(BUILD_AT), onSlip.position[2]] : [rocket.x, DECK, rocket.z];
      place.set(x + Math.cos(angle) * r, y + s * 0.45 + Math.max(0, age) * 1.8, z + Math.sin(angle) * r);
      // They face the camera, and turn slowly.
      flat.copy(camera.quaternion).multiply(roll.setFromAxisAngle(FORWARD, Math.sin(turn) * 0.5 + age * 0.4));
      one.compose(place, flat, size.set(s, s, s)).premultiply(inverse);
      mesh.current!.setMatrixAt(i, one);
      // Darker where it is new, close to the ground.
      mesh.current!.setColorAt(i, shade.set('#e6dcd4').multiplyScalar(0.8 + 0.2 * Math.min(1, Math.max(0, age) * 2)));
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
    if (mesh.current!.instanceColor) mesh.current!.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, PUFFS]} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial map={texture} transparent opacity={0.55} depthWrite={false} />
    </instancedMesh>
  );
}

function Running({ time }: { time: () => number }) {
  return (
    <>
      <Model make={engine} />
      <Flame power={() => flameAt(time())} />
      <Clouds time={time} />
    </>
  );
}

/** Smoke and steam while the player flies it: round puffs that stay where they were made, and roll out over the ground. */
const SMOKE = { most: 150, ground: 16, low: 46, high: 26 } as const;
interface Puff { at: Vector3; way: Vector3; age: number; life: number; big: number; turn: number }
class Smoke {
  private readonly rng = createRng(12);
  private readonly puffs: Puff[] = Array.from({ length: SMOKE.most }, () => ({ at: new Vector3(), way: new Vector3(), age: 1, life: 1, big: 0, turn: 0 }));
  private next = 0;
  private due = 0;
  private readonly tools = { inverse: new Matrix4(), one: new Matrix4(), size: new Vector3(), flat: new Quaternion(), roll: new Quaternion(), shade: new Color(), from: new Vector3() };

  private add(from: Vector3, floor: number, power: number): void {
    const { rng } = this;
    const puff = this.puffs[this.next]!;
    this.next = (this.next + 1) % SMOKE.most;
    const angle = rng.next() * Math.PI * 2;
    const near = from.y - floor < SMOKE.ground;
    const out = near ? 5 + rng.next() * 9 : rng.next() * 1.2;
    puff.at.set(from.x + Math.cos(angle) * 0.6, near ? floor + 0.5 : from.y - 3 - rng.next() * 3, from.z + Math.sin(angle) * 0.6);
    puff.way.set(Math.cos(angle) * out, near ? 0.6 + rng.next() : -9 * power, Math.sin(angle) * out);
    Object.assign(puff, { age: 0, life: near ? 1.6 + rng.next() * 1.4 : 1.1 + rng.next() * 0.9, big: (near ? 1.8 + rng.next() * 1.8 : 0.9 + rng.next() * 0.7) * (0.6 + 0.4 * power), turn: rng.next() * 6 });
  }

  pass(mesh: InstancedMesh, { hull, level }: Trip, camera: Quaternion, seconds: number): void {
    const { inverse, one, size, flat, roll, shade, from } = this.tools;
    const power = level.thrust ?? 0;
    const low = level.y - level.floor < SMOKE.ground;
    // In thin air there is no smoke.
    const air = airAt(wayUp(level.y, SPACE));
    this.due = power > 0.05 ? Math.min(6, this.due + seconds * (low ? SMOKE.low : SMOKE.high) * air) : 0;
    for (; this.due >= 1; this.due -= 1) this.add(from.set(hull.x, level.y, hull.z), level.floor, power);
    inverse.copy(mesh.parent!.matrixWorld).invert();
    this.puffs.forEach((puff, i) => {
      puff.age += seconds / puff.life;
      puff.at.addScaledVector(puff.way, seconds);
      puff.way.multiplyScalar(Math.exp(-1.7 * seconds));
      const s = puff.age < 1 ? puff.big * (0.4 + 1.3 * puff.age ** 0.6) * (1 - puff.age ** 3) : 0;
      flat.copy(camera).multiply(roll.setFromAxisAngle(FORWARD, puff.turn + puff.age * 0.5));
      mesh.setMatrixAt(i, one.compose(puff.at, flat, size.setScalar(s)).premultiply(inverse));
      mesh.setColorAt(i, shade.set('#e6dcd4').multiplyScalar(0.72 + 0.28 * Math.min(1, puff.age * 2)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

function Trail({ trip }: { trip: () => Trip }) {
  const mesh = useRef<InstancedMesh>(null);
  const smoke = useMemo(() => new Smoke(), []);
  const texture = useMemo(() => puffTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(({ camera }, delta) => {
    mesh.current!.parent!.updateWorldMatrix(true, false);
    smoke.pass(mesh.current!, trip(), camera.quaternion, Math.min(delta, 0.1));
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, SMOKE.most]} frustumCulled={false} renderOrder={OVER_SKY}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial map={texture} transparent opacity={0.42} depthWrite={false} />
    </instancedMesh>
  );
}

/** The painted sky of `SpaceScene.tsx` is drawn before this. */
const OVER_SKY = 20;

const GLOW_VERTEX = /* glsl */ `
varying vec3 vNormal_;
varying vec3 vEye;
varying vec3 vAt;
void main() {
  vAt = position;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vEye = -at.xyz;
  vNormal_ = normalMatrix * normal;
  gl_Position = projectionMatrix * at;
}
`;
const GLOW = /* glsl */ `
uniform float uMuch;
uniform float uTime;
varying vec3 vNormal_;
varying vec3 vEye;
varying vec3 vAt;
void main() {
  float facing = abs(dot(normalize(vNormal_), normalize(vEye)));
  // Brightest right below it, and in threads up along its sides.
  float up = clamp(vAt.y / 15.0, 0.0, 1.0);
  float round_ = atan(vAt.z, vAt.x);
  float thread = 0.62 + 0.38 * sin(round_ * 9.0 + sin(vAt.y * 0.7 - uTime * 21.0) * 1.3) * sin(vAt.y * 1.1 - uTime * 34.0 + round_ * 3.0);
  float body = pow(1.0 - up, 2.2) * mix(1.0, thread, min(1.0, up * 3.0)) * smoothstep(0.0, 0.9, facing) * (0.55 + 0.45 * min(1.0, up * 4.0));
  vec3 colour = mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.22, 0.08), smoothstep(0.0, 0.35, up));
  gl_FragColor = vec4(colour * body * uMuch * 0.5, 1.0);
  #include <colorspace_fragment>
}
`;
/** From below it, where the air is pressed together, to high above its nose: how wide and how high. */
const SHELL = [[0, 0], [1.3, 0.12], [2.2, 0.55], [2.75, 1.4], [2.9, 3], [2.7, 6], [2.2, 10], [1.3, 15]] as const;

function heat(shell: Mesh<LatheGeometry, ShaderMaterial>, { level, time, calm }: Trip): void {
  const much = glows(level);
  shell.visible = much > 0.01;
  Object.assign(shell.material.uniforms.uMuch!, { value: much });
  Object.assign(shell.material.uniforms.uTime!, { value: calm ? 0 : time });
}

/** The air glows around what falls fast into it. */
function Glowing({ trip }: { trip: () => Trip }) {
  const shell = useMemo(() => {
    const made = new Mesh(new LatheGeometry(SHELL.map(([x, y]) => new Vector2(x, y)), 40), new ShaderMaterial({
      vertexShader: GLOW_VERTEX, fragmentShader: GLOW, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
      uniforms: { uMuch: { value: 0 }, uTime: { value: 0 } },
    }));
    made.position.y = -1.6;
    made.renderOrder = OVER_SKY + 1;
    return made;
  }, []);
  useEffect(() => () => {
    shell.geometry.dispose();
    shell.material.dispose();
  }, [shell]);
  useFrame(() => heat(shell, trip()));
  return <primitive object={shell} />;
}

function Live({ trip }: { trip: () => Trip }) {
  const seen = useRef(0);
  useFrame((_, delta) => {
    seen.current = MathUtils.damp(seen.current, trip().level.thrust ?? 0, 14, Math.min(delta, 0.1));
  });
  return (
    <>
      <Model make={engine} />
      <Flame power={() => seen.current} size={1.5} spread={() => 1.9 - 0.9 * airAt(wayUp(trip().level.y, SPACE))} above={OVER_SKY + 1} />
      <Glowing trip={trip} />
      <Trail trip={trip} />
    </>
  );
}

const low = { around: 40, above: 6 };
const high = { around: 48, above: 14 };

export default {
  Body,
  painted: white.colour,
  cradle,
  wagon: { side: 1.6, from: -2.7, to: 2.7, wheels: [-2.2, -0.8, 0.8, 2.2], across: [-2, 0, 2], slope: slipTilt },
  level: true,
  waterline: -DECK,
  dock: barge,
  size: [4.8, 10.3, 4.8],
  parts: {
    // In between the posts, from the front.
    engine: { make: engine, hangs: ENGINE_TOPS, path: [[2.8, 7, 0], [2.8, 0, 0]], slides: true, view: { ...low, size: 5 } },
    legs: { make: legs, hangs: LEG_TOPS, beam: true, view: { ...high, size: 7 } },
    fuel: { make: fuel, hangs: FUEL_TOPS, view: { ...high, size: 7 } },
    oxygen: { make: oxygen, hangs: OXYGEN_TOPS, view: { ...high, size: 8 } },
    pipes: { make: pipes, hangs: PIPE_TOPS, beam: true, view: { ...low, around: 22, size: 8 } },
    computer: { make: computer, hangs: COMPUTER_TOPS, view: { ...high, size: 6 } },
    lights: { make: lights, hangs: LIGHT_TOPS, beam: true, view: { ...high, size: 6 }, lamps: LIGHTS },
    fins: { make: fins, hangs: FIN_TOPS, beam: true, view: { ...high, above: 24, size: 7 } },
    thrusters: { make: thrusters, hangs: THRUSTER_TOPS, beam: true, view: { ...high, size: 5 } },
    seats: { make: seats, hangs: SEAT_TOPS, view: { around: 60, above: 24, size: 5 } },
    capsule: { make: capsule, hangs: CAPSULE_TOPS, view: { ...high, size: 6 } },
    hatch: { make: hatch, hangs: [HATCH_TOP], path: [[2, 4, 0], [2, 0, 0]], slides: true, view: { around: 62, above: 8, size: 5 } },
    parachute: { make: parachute, hangs: [PARACHUTE_TOP], view: { ...high, size: 5 } },
    nose: { make: nose, hangs: [NOSE_TOP], view: { ...high, size: 7 } },
  },
  running: { parts: ['engine'], Look: Running, Live },
  drive,
  launch: {
    seconds: SECONDS,
    pose: flight,
    sound: [
      { frequency: 30, to: 44, delay: 0.6, duration: 5, shape: 'sawtooth', volume: 0.09 },
      { frequency: 44, to: 36, delay: 5.4, duration: 10, shape: 'sawtooth', volume: 0.06 },
      { frequency: 36, to: 42, delay: 15.2, duration: 12.7, shape: 'sawtooth', volume: 0.06 },
    ],
    view: { size: [15, 24, 15], around: -36, above: 7 },
  },
} satisfies VehicleModel as VehicleModel;
