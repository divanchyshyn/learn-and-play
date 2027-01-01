import { useCallback, useEffect, useMemo } from 'react';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model } from '../Model';
import { bar } from '../shapes';
import { CastConcrete } from '../surface';
import { quayEdge } from './Harbour';

/**
 * A block of quay with a timber edge towards the player and on both sides, for
 * a scene of its own. `x` and `z` are from and to, and `top` is above the sea.
 */
export function Quay({ x: [x0, x1], z: [z0, z1], top = 2, deep = 6 }: { x: readonly [number, number]; z: readonly [number, number]; top?: number; deep?: number }) {
  const block = useMemo(() => bar(x1 - x0, deep, z1 - z0).translate((x0 + x1) / 2, top - deep / 2, (z0 + z1) / 2), [x0, x1, z0, z1, top, deep]);
  useEffect(() => () => block.dispose(), [block]);
  const edge = useCallback(() => {
    const y = top + 0.13;
    return mergeGeometries([
      quayEdge([x0 + 0.13, y, z1 - 0.13], [x1 - 0.13, y, z1 - 0.13]),
      quayEdge([x0 + 0.13, y, z0], [x0 + 0.13, y, z1 - 0.3]),
      quayEdge([x1 - 0.13, y, z0], [x1 - 0.13, y, z1 - 0.3]),
    ]);
  }, [x0, x1, z0, z1, top]);
  return (
    <>
      <mesh geometry={block} castShadow receiveShadow>
        <CastConcrete />
      </mesh>
      <Model make={edge} />
    </>
  );
}
