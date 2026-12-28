import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, PointsMaterial } from 'three';
import { useLook } from '../LookContext';
import type { Point } from '../shapes';
import { glowTexture } from '../textures';

/** Glowing lamps, all in one draw call. They only shine themselves; light on other things is a `Floodlight`. */
export function Glow({ at, colour = '#ffd9a0', size = 2.4 }: { at: readonly Point[]; colour?: string; size?: number }) {
  const { lamps } = useLook();
  const { geometry, material } = useMemo(() => {
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(new Float32Array(at.flat()), 3));
    return {
      geometry: made,
      material: new PointsMaterial({ map: glowTexture(), size, color: new Color(colour).multiplyScalar(2.2 * lamps), transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }),
    };
  }, [at, colour, size, lamps]);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  return <points geometry={geometry} material={material} />;
}

/** A work lamp that lights what it points at. Costly on a phone: use two or three in a scene. */
export function Floodlight({ at, to, colour = '#ffe2b4', strength = 420, angle = 0.7 }: { at: Point; to: Point; colour?: string; strength?: number; angle?: number }) {
  const { lamps } = useLook();
  if (lamps < 0.5) return null;
  return (
    <spotLight position={[...at]} color={colour} intensity={strength * lamps} angle={angle} penumbra={0.8} decay={2} distance={45}>
      <object3D attach="target" position={[to[0] - at[0], to[1] - at[1], to[2] - at[2]]} />
    </spotLight>
  );
}
