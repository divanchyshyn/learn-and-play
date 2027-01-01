import { useEffect, useMemo } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import type { BufferGeometry } from 'three';
import { ownShadow } from './ownShadow';
import { Surface } from './surface';

/**
 * Something built with `Solid`, in one draw call. `make` runs again only when it
 * changes, so give it a function from outside the component or from `useCallback`.
 */
export function Model({ make, scale = 1, ...mesh }: { make: () => BufferGeometry; scale?: number } & Omit<ThreeElements['mesh'], 'args' | 'children' | 'geometry' | 'scale'>) {
  const geometry = useMemo(() => make(), [make]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh ref={ownShadow} castShadow receiveShadow {...mesh} geometry={geometry} scale={scale}>
      <Surface scale={scale} />
    </mesh>
  );
}
