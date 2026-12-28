import { noiseTexture } from './textures';

/** Materials go inside a mesh, like the ones in three: `<mesh><boxGeometry /><Steel /></mesh>`. */
export function Steel({ colour = '#8c979c', worn = 0.5 }: { colour?: string; worn?: number }) {
  const grain = noiseTexture();
  return <meshStandardMaterial color={colour} metalness={0.9} roughness={0.35 + 0.5 * worn} roughnessMap={grain} bumpMap={grain} bumpScale={0.4 * worn} />;
}

/** Painted steel, such as a hull or a machine. Take a colour from `paint`. */
export function Paint({ colour }: { colour: string }) {
  const grain = noiseTexture();
  return <meshPhysicalMaterial color={colour} roughness={0.75} roughnessMap={grain} bumpMap={grain} bumpScale={0.3} clearcoat={0.35} clearcoatRoughness={0.35} />;
}

export function Concrete({ colour = '#9a9c98' }: { colour?: string }) {
  const grain = noiseTexture();
  return <meshStandardMaterial color={colour} roughness={0.95} bumpMap={grain} bumpScale={2.5} />;
}

export function Rubber({ colour = '#22272a' }: { colour?: string }) {
  const grain = noiseTexture();
  return <meshStandardMaterial color={colour} roughness={0.9} bumpMap={grain} bumpScale={0.6} />;
}
