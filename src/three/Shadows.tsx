import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { CanvasTexture } from 'three';
import type { Point } from './shapes';

/**
 * Draws the shadows again only when `version` changes, or while `moving`. Put it
 * in a scene where most things stand still: it saves drawing everything twice.
 */
export function StillShadows({ version = 0, moving = false, every = 1 }: { version?: unknown; moving?: boolean; /** Draws them only in every so many pictures. */ every?: number }) {
  const gl = useThree((state) => state.gl);
  /** A few frames more, because models and light arrive one after another. */
  const more = useRef(0);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useEffect(() => {
    more.current = 6;
  }, [version, moving]);
  /** Pictures since the shadows were drawn. */
  const since = useRef(Infinity);
  useFrame(() => {
    if (!moving && more.current <= 0) return;
    since.current += 1;
    if (since.current < every) return;
    since.current = 0;
    gl.shadowMap.needsUpdate = true;
    more.current -= 1;
  });
  return null;
}

let shade: CanvasTexture | null = null;
function shadeTexture(): CanvasTexture {
  if (shade) return shade;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(64, 64);
  const soft = (t: number): number => {
    const v = Math.min(1, (1 - Math.abs(t * 2 - 1)) / 0.5);
    return v * v * (3 - 2 * v);
  };
  for (let i = 0; i < 64 * 64; i += 1) pixels.data[i * 4 + 3] = 255 * soft((i % 64) / 63) * soft(Math.floor(i / 64) / 63);
  context.putImageData(pixels, 0, 0);
  shade = new CanvasTexture(canvas);
  return shade;
}

/** Soft darkness on the ground under something large, where little of the sky is seen. `size` is x and z. */
export function Shade({ position, size, strength = 0.75, tilt = 0 }: { position: Point; size: readonly [number, number]; strength?: number; tilt?: number }) {
  return (
    <mesh position={[...position]} rotation={[-Math.PI / 2 - tilt, 0, 0]}>
      <planeGeometry args={[...size]} />
      <meshBasicMaterial map={shadeTexture()} transparent opacity={strength} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}
