import { useEffect, useMemo } from 'react';
import { MeshBasicMaterial } from 'three';
import type { BufferGeometry } from 'three';
import { Glow } from '../harbour/Lamps';
import type { Lamp } from '../harbour/Lamps';
import { once } from '../once';
import { sectors } from '../sectors';
import { Solid } from '../solid';
import { Surface } from '../surface';
import { Panes, raise } from './houses';
import { fields } from './fields';
import { Forest } from './Forest';
import { Lake } from './Lake';
import { Resort } from './Resort';
import { roads } from './road';
import { Smoke } from './Smoke';
import { sites } from './sites';
import { slopes } from './slope';
import { streetLamps } from './street';
import { Traffic } from './Traffic';

/** Parts around the fjord. Only those in the picture are drawn. */
const PARTS = 12;

const build = once((): { walls: BufferGeometry[]; panes: BufferGeometry; lamps: readonly Lamp[] } => {
  const [solid, panes] = [new Solid(), new Panes()];
  for (const site of sites()) raise(solid, panes, site);
  fields(solid);
  const lamps = [...streetLamps(solid), ...roads(solid), ...slopes(solid)];
  return { walls: sectors(solid.build(), PARTS), panes: panes.build(), lamps };
});

/** The people around the fjord: the town and the fishing village, with light in the windows, and the forest and the road between them. */
export function Shoreline() {
  const { walls, panes, lamps, glass } = useMemo(() => ({ ...build(), glass: new MeshBasicMaterial({ vertexColors: true }) }), []);
  useEffect(() => () => {
    for (const part of walls) part.dispose();
    panes.dispose();
    glass.dispose();
  }, [walls, panes, glass]);
  return (
    <>
      {walls.map((part, i) => <mesh key={i} geometry={part}><Surface /></mesh>)}
      <mesh geometry={panes} material={glass} />
      <Glow lamps={lamps} size={11} />
      <Forest />
      <Traffic />
      <Resort />
      <Lake />
      <Smoke />
    </>
  );
}
