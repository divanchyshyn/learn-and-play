import { createContext, use, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { createRng } from '../maths';

/** Soft, seamless noise from coarse to fine: the wear and grain on every surface. */
function createGrain(size = 256): DataTexture {
  const { next } = createRng('grain');
  const height = new Float32Array(size * size);
  let total = 0;
  for (const [cells, weight] of [[8, 1], [32, 0.6], [128, 0.5]] as const) {
    const grid = Array.from({ length: cells * cells }, next);
    const at = (x: number, y: number): number => grid[(y % cells) * cells + (x % cells)]!;
    const smooth = (t: number): number => t * t * (3 - 2 * t);
    for (let i = 0; i < height.length; i += 1) {
      const [u, v] = [((i % size) / size) * cells, (Math.floor(i / size) / size) * cells];
      const [x, y] = [Math.floor(u), Math.floor(v)];
      const [s, t] = [smooth(u - x), smooth(v - y)];
      const [top, bottom] = [at(x, y) * (1 - s) + at(x + 1, y) * s, at(x, y + 1) * (1 - s) + at(x + 1, y + 1) * s];
      height[i]! += weight * (top * (1 - t) + bottom * t);
    }
    total += weight;
  }
  const data = new Uint8Array(size * size * 4);
  height.forEach((h, i) => data.fill(Math.round((h / total) * 255), i * 4, i * 4 + 4));
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const Grain = createContext<DataTexture | null>(null);

/** Shares one grain texture in a scene, and frees it with the scene. `Stage` has it. */
export function GrainProvider({ children }: { children: ReactNode }) {
  const grain = useMemo(() => createGrain(), []);
  useEffect(() => () => grain.dispose(), [grain]);
  return <Grain value={grain}>{children}</Grain>;
}

/** Materials go inside a mesh, like the ones in three: `<mesh><boxGeometry /><Steel /></mesh>`. */
export function Steel({ colour = '#8c979c', worn = 0.5 }: { colour?: string; worn?: number }) {
  const grain = use(Grain);
  return <meshStandardMaterial color={colour} metalness={0.9} roughness={0.35 + 0.5 * worn} roughnessMap={grain} bumpMap={grain} bumpScale={0.4 * worn} />;
}

/** Painted steel, such as a hull or a machine. Take a colour from `paint`. */
export function Paint({ colour }: { colour: string }) {
  const grain = use(Grain);
  return <meshPhysicalMaterial color={colour} roughness={0.75} roughnessMap={grain} bumpMap={grain} bumpScale={0.3} clearcoat={0.35} clearcoatRoughness={0.35} />;
}

export function Concrete({ colour = '#9a9c98' }: { colour?: string }) {
  const grain = use(Grain);
  return <meshStandardMaterial color={colour} roughness={0.95} bumpMap={grain} bumpScale={2.5} />;
}

export function Rubber({ colour = '#22272a' }: { colour?: string }) {
  const grain = use(Grain);
  return <meshStandardMaterial color={colour} roughness={0.9} bumpMap={grain} bumpScale={0.6} />;
}
