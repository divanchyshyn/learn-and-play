import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { RefObject } from 'react';
import { DoubleSide, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { finish, Solid } from '../three';
import { UNMIRRORED } from '../three/layers';
import { skin, turned } from '../three/shapes';
import { useReducedMotion } from '../ui';
import { GEESE, gooseAt, PLACED } from './geese';
import type { Flown } from './geese';
import type { Trip } from './trip';

/** A greylag goose that flies towards +z, with its wings out. About 400 triangles. */
export function goose(): BufferGeometry {
  const coat = (colour: string) => ({ ...finish.painted(colour, 0), roughness: 0.95 });
  const [grey, pale, brown, white] = [coat('#958b7d'), coat('#c2bab0'), coat('#6f6355'), coat('#e4e0d6')];
  const solid = new Solid()
    .add(turned([[-0.42, 0.02], [-0.3, 0.09], [-0.08, 0.15], [0.1, 0.15], [0.24, 0.1], [0.34, 0.055]], 9).rotateX(Math.PI / 2), grey)
    // The neck is stretched out, with the head and an orange bill.
    .add(turned([[0.3, 0.06], [0.5, 0.04], [0.68, 0.038], [0.74, 0.055], [0.82, 0.045], [0.86, 0.02]], 8).rotateX(Math.PI / 2).translate(0, 0.01, 0), brown)
    .add(turned([[0.84, 0.028], [0.95, 0.008]], 6).rotateX(Math.PI / 2), coat('#d9792b'))
    .add(skin((u, v, out) => out.set((u - 0.5) * (0.12 + v * 0.16), 0.03, -0.36 - v * 0.2), 3, 1), white);
  for (const side of [1, -1]) {
    const wing = (from: number, to: number, up: number) => skin((u, v, out) => {
      const long = from + (to - from) * u;
      const chord = 0.3 * (1 - (long / 0.9) ** 3 * 0.75);
      const front = 0.16 - Math.max(0, long - 0.38) * 0.38;
      out.set(side * (0.06 + long * 0.84), 0.06 + up + Math.sin(v * Math.PI) * 0.012, front - v * chord);
    }, 5, 2);
    solid.add(wing(0, 0.42, 0), pale).add(wing(0.4, 0.9, 0), brown);
  }
  return solid.build();
}

/** Beats a second. Each is a little behind the one in front of it, so that a wave runs through the flock. */
const BEATS = 2.6;
/** A goose goes aside for what comes so close. */
const ROOM = 8.5;

export function Geese({ trip }: { trip: RefObject<Trip> }) {
  const calm = useReducedMotion();
  const made = useMemo(() => {
    const shape = goose();
    const beat = new InstancedBufferAttribute(new Float32Array(GEESE), 1);
    shape.setAttribute('beat', beat);
    const feathers = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide });
    feathers.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float beat;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          // The wing turns at the shoulder, and its tip comes after.
          float out_ = max(0.0, abs(position.x) - 0.06);
          float lift = (sin(beat - out_ * 1.5) * 0.62 + 0.08) * smoothstep(0.0, 0.1, out_);
          transformed.y += out_ * sin(lift);
          transformed.x = sign(position.x) * (abs(position.x) - out_ * (1.0 - cos(lift)));`);
    };
    const mesh = new InstancedMesh(shape, feathers, GEESE);
    mesh.frustumCulled = false;
    mesh.layers.set(UNMIRRORED);
    return { mesh, beat, aside: new Float32Array(GEESE * 3), dispose: () => { mesh.dispose(); shape.dispose(); feathers.dispose(); } };
  }, []);
  useEffect(() => () => made.dispose(), [made]);
  const own = useMemo(() => ({ at: { x: 0, y: 0, z: 0, heading: 0 } as Flown, place: new Vector3(), turn: new Quaternion(), lean: new Euler(0, 0, 0, 'YXZ'), size: new Vector3(1.55, 1.55, 1.55), matrix: new Matrix4() }), []);
  useFrame((_, delta) => {
    const { flock, hull, level, time } = trip.current;
    const { mesh, beat, aside } = made;
    const { at, place, turn, lean, size, matrix } = own;
    const soon = 1 - Math.exp(-3 * Math.min(delta, 0.1));
    for (let i = 0; i < GEESE; i += 1) {
      const [back, side] = PLACED[i]!;
      const sways = calm ? 0 : Math.sin(time * 0.7 + i * 2.1) * 0.35;
      gooseAt(flock.turn, back + sways, side - sways * 0.6, at);
      at.y += sways * 0.5;
      const [dx, dy, dz] = [at.x - hull.x, at.y - level.y - 1.5, at.z - hull.z];
      const far = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const push = Math.max(0, ROOM - far) / far;
      const k = i * 3;
      aside[k]! += (dx * push - aside[k]!) * soon;
      aside[k + 1]! += ((dy + 1) * push - aside[k + 1]!) * soon;
      aside[k + 2]! += (dz * push - aside[k + 2]!) * soon;
      place.set(at.x + aside[k]!, at.y + aside[k + 1]!, at.z + aside[k + 2]!);
      mesh.setMatrixAt(i, matrix.compose(place, turn.setFromEuler(lean.set(0, at.heading, 0.1)), size));
      beat.array[i] = calm ? 0.4 + i : time * BEATS * Math.PI * 2 - back * 0.45 + i * 0.3;
    }
    mesh.instanceMatrix.needsUpdate = true;
    beat.needsUpdate = true;
  });
  return <primitive object={made.mesh} />;
}
