import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { MeshBasicMaterial } from 'three';
import { Glow } from '../harbour/Lamps';
import { Surface } from '../surface';
import { Forklift, Gulls, Walkers } from './Movers';
import { quarter } from './quarter';
import type { Built } from './quarter';
import { yardLife } from './yard';

function Standing({ make }: { make: () => Built }) {
  const camera = useThree((state) => state.camera);
  // The camera sees this layer, and the mirror in the sea does not.
  useEffect(() => camera.layers.enable(1), [camera]);
  const made = useMemo(() => ({ ...make(), glass: new MeshBasicMaterial({ vertexColors: true }) }), [make]);
  useEffect(() => () => {
    made.solid.dispose();
    made.small.dispose();
    made.panes.dispose();
    made.glass.dispose();
  }, [made]);
  return (
    <>
      <mesh geometry={made.solid} castShadow receiveShadow><Surface /></mesh>
      <mesh geometry={made.small} layers={1} castShadow receiveShadow><Surface /></mesh>
      <mesh geometry={made.panes} material={made.glass} />
      {made.lamps.length > 0 && <Glow lamps={made.lamps} size={3} />}
      <Glow lamps={made.bulbs} size={1.9} />
    </>
  );
}

const AROUND_YARD = { x: 22, z: -24, y: 17, wide: 21 } as const;
/** Work and breaks on the quay around the slip. */
export function YardLife() {
  return (
    <>
      <Standing make={yardLife} />
      <Forklift />
      <Gulls {...AROUND_YARD} />
    </>
  );
}

const AROUND_MARINA = { x: 52, z: 92, y: 18, wide: 26 } as const;
/** The harbour quarter behind the yard, the marina, and the hill with trees at the end of the island. */
export function Quarter() {
  return (
    <>
      <Standing make={quarter} />
      <Walkers />
      <Gulls {...AROUND_MARINA} />
    </>
  );
}
