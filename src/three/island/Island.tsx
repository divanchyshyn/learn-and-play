import { useFrame, useThree } from '@react-three/fiber';
import { useContext, useEffect, useMemo, useRef } from 'react';
import { MeshBasicMaterial } from 'three';
import type { Mesh } from 'three';
import { Glow } from '../harbour/Lamps';
import { once } from '../once';
import { Quality } from '../quality';
import { Surface } from '../surface';
import { Forklift, Gulls, Walkers } from './Movers';
import { quarter } from './quarter';
import type { Built } from './quarter';
import { yardLife } from './yard';

/** Metres from here to where the small things can no longer be seen. */
interface Seen { x: number; z: number; far: number; shadows: boolean }
function Standing({ make, seen }: { make: () => Built; seen: Seen }) {
  const small = useRef<Mesh>(null);
  const slower = useContext(Quality);
  useFrame(({ camera: { position } }) => {
    small.current!.visible = Math.hypot(position.x - seen.x, position.z - seen.z) < Math.max(70, seen.far / (1 + slower));
  });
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
      <mesh ref={small} geometry={made.small} layers={1} castShadow={seen.shadows} receiveShadow><Surface /></mesh>
      <mesh geometry={made.panes} material={made.glass} />
      {made.lamps.length > 0 && <Glow lamps={made.lamps} size={3} />}
      <Glow lamps={made.bulbs} size={1.9} />
    </>
  );
}

const [yardOnce, quarterOnce] = [once(yardLife), once(quarter)];
const YARD: Seen = { x: 12, z: -2, far: 130, shadows: true };
const SQUARE: Seen = { x: 50, z: 66, far: 140, shadows: false };
const AROUND_YARD = { x: 22, z: -24, y: 17, wide: 21 } as const;
/** Work and breaks on the quay around the slip. */
export function YardLife() {
  return (
    <>
      <Standing make={yardOnce} seen={YARD} />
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
      <Standing make={quarterOnce} seen={SQUARE} />
      <Walkers />
      <Gulls {...AROUND_MARINA} />
    </>
  );
}
