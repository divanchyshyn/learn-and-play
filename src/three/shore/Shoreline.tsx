import { useEffect, useMemo } from 'react';
import { MeshBasicMaterial } from 'three';
import type { BufferGeometry } from 'three';
import { Glow } from '../harbour/Lamps';
import type { Lamp } from '../harbour/Lamps';
import { Solid } from '../solid';
import { Surface } from '../surface';
import { Panes, raise } from './houses';
import { streetLamps } from './street';
import { sites } from './sites';

function build(): { walls: BufferGeometry; panes: BufferGeometry; lamps: readonly Lamp[] } {
  const [solid, panes] = [new Solid(), new Panes()];
  for (const site of sites()) raise(solid, panes, site);
  const lamps = streetLamps(solid);
  return { walls: solid.build(), panes: panes.build(), lamps };
}

/** The people around the fjord: the town and the fishing village, with light in the windows. Three draw calls. */
export function Shoreline() {
  const { walls, panes, lamps, glass } = useMemo(() => ({ ...build(), glass: new MeshBasicMaterial({ vertexColors: true }) }), []);
  useEffect(() => () => {
    walls.dispose();
    panes.dispose();
    glass.dispose();
  }, [walls, panes, glass]);
  return (
    <>
      <mesh geometry={walls}><Surface /></mesh>
      <mesh geometry={panes} material={glass} />
      <Glow lamps={lamps} size={7} />
    </>
  );
}
