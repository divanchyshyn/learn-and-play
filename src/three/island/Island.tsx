import { useFrame } from '@react-three/fiber';
import { useContext, useEffect, useMemo, useRef } from 'react';
import { MeshBasicMaterial } from 'three';
import type { BufferGeometry, Mesh } from 'three';
import { Glow } from '../harbour/Lamps';
import { STAND_IN, UNMIRRORED } from '../layers';
import { swapForShadow, withLightShadow } from '../lightShadow';
import { once } from '../once';
import { Quality } from '../quality';
import { simplify } from '../simplify';
import { Surface } from '../surface';
import { Forklift, Gulls, Walkers } from './Movers';
import { quarter } from './quarter';
import type { Built } from './quarter';
import { yardLife } from './yard';

/** Metres from here to where the small things can no longer be seen. */
interface Seen { x: number; z: number; far: number; shadows: boolean }
/** `simpler` is for the mirror in the sea. Left out: it is not mirrored. */
interface Both extends Built { simpler: BufferGeometry | null }
function Standing({ make, seen }: { make: () => Both; seen: Seen }) {
  const small = useRef<Mesh>(null);
  useEffect(() => swapForShadow(small.current!), []);
  const slower = useContext(Quality);
  useFrame(({ camera: { position } }) => {
    small.current!.visible = Math.hypot(position.x - seen.x, position.z - seen.z) < Math.max(70, seen.far / (1 + slower));
  });
  const made = useMemo(() => ({ ...make(), glass: new MeshBasicMaterial({ vertexColors: true }) }), [make]);
  useEffect(() => () => {
    made.solid.dispose();
    made.simpler?.dispose();
    made.small.dispose();
    made.panes.dispose();
    made.glass.dispose();
  }, [made]);
  return (
    <>
      <mesh geometry={made.solid} layers={UNMIRRORED} castShadow={made.simpler !== null} receiveShadow><Surface /></mesh>
      {made.simpler && <mesh geometry={made.simpler} layers={STAND_IN} receiveShadow><Surface /></mesh>}
      <mesh ref={small} geometry={made.small} layers={UNMIRRORED} castShadow={seen.shadows} receiveShadow><Surface /></mesh>
      <mesh geometry={made.panes} material={made.glass} />
      {made.lamps.length > 0 && <Glow lamps={made.lamps} size={3} />}
      <Glow lamps={made.bulbs} size={1.9} />
    </>
  );
}

/** With a simpler shape for the mirror in the sea. */
const both = (make: () => Built, lightly = false) => once((): Both => {
  const built = make();
  return { ...built, small: lightly ? withLightShadow(built.small, 0.06) : built.small, simpler: simplify(built.solid, 0.2) };
});
const [yardOnce, yardNear, quarterOnce] = [both(yardLife), both(() => yardLife(true), true), both(quarter)];
/** The quarter from the slip: at least 45 m away, behind the quay that hides its mirror image, and out of reach of the shadows. */
const quarterDistant = once((): Both => {
  const built = quarterOnce();
  return { ...built, solid: simplify(built.solid, 0.1), small: simplify(built.small, 0.1), simpler: null };
});
const YARD: Seen = { x: 12, z: -2, far: 130, shadows: true };
const SQUARE: Seen = { x: 50, z: 66, far: 140, shadows: false };
const AROUND_YARD = { x: 22, z: -24, y: 17, wide: 21 } as const;
/** Work and breaks on the quay around the slip. `near` has more detail. */
export function YardLife({ near = false }: { near?: boolean }) {
  return (
    <>
      <Standing make={near ? yardNear : yardOnce} seen={YARD} />
      <Forklift />
      <Gulls {...AROUND_YARD} />
    </>
  );
}

const AROUND_MARINA = { x: 52, z: 92, y: 18, wide: 26 } as const;
/** The harbour quarter behind the yard, the marina, and the hill with trees at the end of the island. `distant` is for the Workshop. */
export function Quarter({ distant = false }: { distant?: boolean }) {
  return (
    <>
      <Standing make={distant ? quarterDistant : quarterOnce} seen={SQUARE} />
      <Walkers />
      <Gulls {...AROUND_MARINA} />
    </>
  );
}
