import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, PointsMaterial } from 'three';
import type { Point } from '../shapes';
import { glowTexture } from '../textures';

export interface Lamp {
  at: Point;
  colour?: string;
}

/** Glowing lamps, all in one draw call. They only shine themselves; light on other things is a `Floodlight`. */
export function Glow({ lamps, size = 2.6 }: { lamps: readonly Lamp[]; size?: number }) {
  const { geometry, material } = useMemo(() => {
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(new Float32Array(lamps.flatMap(({ at }) => at)), 3));
    made.setAttribute('color', new BufferAttribute(new Float32Array(lamps.flatMap(({ colour = '#ffd9a0' }) => new Color(colour).multiplyScalar(2.4).toArray())), 3));
    const material = new PointsMaterial({ map: glowTexture(), size, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false });
    // A little nearer than it is, so that the lamp itself does not cover its glow.
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  mvPosition.z += 0.5;\n  gl_Position = projectionMatrix * mvPosition;');
    };
    return { geometry: made, material };
  }, [lamps, size]);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  return <points geometry={geometry} material={material} />;
}

/** A work lamp that lights what it points at. Costly on a phone: use one, at most two, in a scene. */
export function Floodlight({ at, to, colour = '#ffe2b4', strength = 420, angle = 0.7 }: { at: Point; to: Point; colour?: string; strength?: number; angle?: number }) {
  return (
    <spotLight position={[...at]} color={colour} intensity={strength} angle={angle} penumbra={0.8} decay={2} distance={45}>
      <object3D attach="target" position={[to[0] - at[0], to[1] - at[1], to[2] - at[2]]} />
    </spotLight>
  );
}
