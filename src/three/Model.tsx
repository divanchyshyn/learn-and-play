import { useEffect, useMemo } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import type { BufferGeometry } from 'three';
import { STAND_IN, UNMIRRORED } from './layers';
import { withLightShadow } from './lightShadow';
import { ownShadow } from './ownShadow';
import { simplify } from './simplify';
import { Surface } from './surface';
import type { Extra } from './surface';

/**
 * Something built with `Solid`, in one draw call. `make` runs again only when it
 * changes, so give it a function from outside the component or from `useCallback`.
 * With `mirrored` the sea mirrors a simpler shape of it, without what is smaller than so many metres.
 * `extra` is for its `Surface`.
 * With `shadowed` its shadow is that of such a simpler shape.
 */
export function Model({ make, scale = 1, mirrored, shadowed, extra, ...mesh }: { make: () => BufferGeometry; scale?: number; mirrored?: number; shadowed?: number; extra?: Extra | undefined } & Omit<ThreeElements['mesh'], 'args' | 'children' | 'geometry' | 'scale'>) {
  const geometry = useMemo(() => (shadowed === undefined ? make() : withLightShadow(make(), shadowed)), [make, shadowed]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const simpler = useMemo(() => (mirrored === undefined ? null : simplify(geometry, mirrored)), [geometry, mirrored]);
  useEffect(() => () => simpler?.dispose(), [simpler]);
  return (
    <mesh ref={ownShadow} castShadow receiveShadow layers={simpler ? UNMIRRORED : 0} {...mesh} geometry={geometry} scale={scale}>
      <Surface scale={scale} {...(extra && { extra })} />
      {simpler && <mesh geometry={simpler} layers={STAND_IN} receiveShadow><Surface scale={scale} /></mesh>}
    </mesh>
  );
}
