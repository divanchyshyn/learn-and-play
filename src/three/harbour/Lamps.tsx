import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, MeshBasicMaterial, PointsMaterial } from 'three';
import type { SpotLight } from 'three';
import { air } from '../air';
import { look } from '../look';
import type { Point } from '../shapes';
import { glowTexture } from '../textures';

/** Lamps with their own power. */
const ALWAYS = { value: 1 };

export interface Lamp {
  at: Point;
  colour?: string;
}

/**
 * Glowing lamps, all in one draw call. They only shine themselves; light on other things is a `Floodlight`. Fog hides those
 * that are far away. With `mains` they get their power from the town, and go out in a power cut.
 */
export function Glow({ lamps, size = 2.6, mains = false }: { lamps: readonly Lamp[]; size?: number; mains?: boolean }) {
  const { geometry, material } = useMemo(() => {
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(new Float32Array(lamps.flatMap(({ at }) => at)), 3));
    made.setAttribute('color', new BufferAttribute(new Float32Array(lamps.flatMap(({ colour = '#ffd9a0' }) => new Color(colour).multiplyScalar(2.4).toArray())), 3));
    const material = new PointsMaterial({ map: glowTexture(), size, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false });
    // A little nearer than it is, so that the lamp itself does not cover its glow.
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uPower: mains ? air.uniforms.uLamps : ALWAYS, uHazeDensity: air.uniforms.uHazeDensity });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uPower;\nuniform float uHazeDensity;')
        .replace('#include <project_vertex>', `#include <project_vertex>
  mvPosition.z += 0.5;
  gl_Position = projectionMatrix * mvPosition;
  float thick = max(0.0, uHazeDensity - ${look.haze.density.toFixed(5)}) * mvPosition.z * 0.8;
  vColor.rgb *= uPower * exp(-thick * thick);`);
    };
    return { geometry: made, material };
  }, [lamps, size, mains]);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  return <points geometry={geometry} material={material} />;
}

/** For windows with light in them, which go dark in a power cut. */
export function windowGlass(): MeshBasicMaterial {
  const glass = new MeshBasicMaterial({ vertexColors: true });
  glass.color = air.panes;
  return glass;
}

/** A work lamp that lights what it points at. Costly on a phone: use one, at most two, in a scene. */
export function Floodlight({ at, to, colour = '#ffe2b4', strength = 420, angle = 0.7 }: { at: Point; to: Point; colour?: string; strength?: number; angle?: number }) {
  const light = useRef<SpotLight>(null);
  useFrame(() => {
    if (light.current) light.current.intensity = strength * air.now.lamps;
  });
  return (
    <spotLight ref={light} position={[...at]} color={colour} angle={angle} penumbra={0.8} decay={2} distance={45}>
      <object3D attach="target" position={[to[0] - at[0], to[1] - at[1], to[2] - at[2]]} />
    </spotLight>
  );
}
