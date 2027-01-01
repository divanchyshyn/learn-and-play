import { useEffect } from 'react';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model } from '../Model';
import { paint } from '../look';
import { once } from '../once';
import { bar, beam, box, cable, rod } from '../shapes';
import type { Point } from '../shapes';
import { finish, Solid } from '../solid';
import { CastConcrete, Surface } from '../surface';
import { YardLife } from '../island/Island';
import { Water } from '../Water';
import { Hills } from './Hills';
import { Floodlight, Glow } from './Lamps';
import { container, lampMast, mooring, quayLadder, quayTyre, shed, shedInside } from './models';
import { CRANE_AT, QUAY, QUAYS, SHED_AT, slipEnd, slipHeight, slipTop } from './places';

/** Moves something made with `Solid` to its place. `turn` is in degrees. */
export const placed = (piece: BufferGeometry, [x, y, z]: Point, turn = 0): BufferGeometry => piece.rotateY((turn * Math.PI) / 180).translate(x, y, z);

const yellow = finish.painted(paint.safetyYellow, 0.6);

/** A timber edge with steel plates, along the top of a quay. */
export function quayEdge(from: Point, to: Point): BufferGeometry {
  const solid = new Solid().add(beam(from, to, 0.28, 0.26), { ...finish.timber, colour: '#6f6656' });
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const count = Math.max(1, Math.floor(Math.hypot(dx, dz) / 2.4));
  for (let i = 0; i <= count; i += 1) {
    solid.add(bar(0.34, 0.04, 0.34).translate(from[0] + (dx * i) / count, from[1] + 0.135, from[2] + (dz * i) / count), i % 2 ? yellow : finish.darkSteel);
  }
  return solid.build();
}

/** The concrete: quays on both sides of the slip, a pier head, and the slip itself. */
const ground = once((): BufferGeometry => {
  const block = (x0: number, x1: number, z0: number, z1: number) => bar(x1 - x0, 6, z1 - z0).translate((x0 + x1) / 2, QUAY - 3, (z0 + z1) / 2);
  return mergeGeometries([
    ...QUAYS.map(({ x, z }) => block(...x, ...z)),
    beam([0, slipHeight(slipTop) - 0.5, slipTop], [0, slipHeight(slipEnd) - 0.5, slipEnd], 9.98, 1),
  ]);
});

const MASTS: readonly { at: Point; turn: number }[] = [{ at: [7, QUAY, 1.5], turn: 180 }, { at: [19, QUAY, 12], turn: 200 }];
const LAMPS = MASTS.map(({ at: [x, y, z] }) => ({ at: [x - 0.3, y + 8.4, z] as Point }));

/** Everything that stands still, in one piece. */
const yard = once((): BufferGeometry => {
  const solid = new Solid();
  for (const x of [-1.9, 1.9]) solid.add(beam([x, slipHeight(slipTop) + 0.05, slipTop], [x, slipHeight(slipEnd) + 0.05, slipEnd], 0.13, 0.16), finish.darkSteel);
  for (const z of [-2.6, 2.6]) solid.add(beam([8.5, QUAY + 0.03, CRANE_AT[2] + z], [20, QUAY + 0.03, CRANE_AT[2] + z], 0.1, 0.14), finish.steel);
  for (const [x, z, colour] of [[7.1, 6.4, '#27506a'], [7.8, 6.1, '#27506a'], [7.5, 6.85, '#8a2a1c']] as const) {
    solid.add(rod([x, QUAY, z], [x, QUAY + 0.88, z], 0.29, 18), finish.painted(colour, 0.8));
    for (const y of [0.29, 0.58, 0.87]) solid.add(rod([x, QUAY + y - 0.015, z], [x, QUAY + y + 0.015, z], 0.305, 18), finish.painted(colour, 0.8));
  }
  for (let layer = 0; layer < 4; layer += 1) {
    for (let i = 0; i < 4; i += 1) solid.add(box(0.28, 0.26, 3.4, 0.02).translate(-7 + i * 0.31, QUAY + 0.16 + layer * 0.28, 3 + (layer % 2) * 0.12), finish.timber);
  }
  for (let i = 0; i < 5; i += 1) solid.add(bar(2.4, 0.025, 1.3).translate(9.4 + i * 0.03, QUAY + 0.14 + i * 0.03, 7.5 - i * 0.02), finish.darkSteel);
  for (const z of [7, 8]) solid.add(bar(2.4, 0.12, 0.12).translate(9.4, QUAY + 0.06, z), finish.timber);
  solid.add(cable(Array.from({ length: 80 }, (_, i): Point => {
    const away = 0.42 + (i % 13) * 0.012;
    return [-6.6 + Math.cos(i * 0.5) * away, QUAY + 0.05 + Math.floor(i / 13) * 0.075, -3.4 + Math.sin(i * 0.5) * away];
  }), 0.04, 260, 5), finish.rope);

  const top = QUAY + 0.13;
  const edges: [Point, Point][] = [
    [[-8.87, top, -20], [-8.87, top, 40]], [[5.2, top, -19.87], [70, top, -19.87]],
    [[-12.87, top, -31.9], [-12.87, top, -20.1]], [[-12.8, top, -31.87], [-5.1, top, -31.87]], [[-12.8, top, -20.13], [-9.1, top, -20.13]],
  ];
  return mergeGeometries([
    solid.build(),
    ...edges.map(([from, to]) => quayEdge(from, to)),
    ...[-17, -10, 1, 12].map((z) => placed(quayTyre(), [-9, QUAY, z])),
    ...[-24, -29].map((z) => placed(quayTyre(), [-13, QUAY, z])),
    ...[8, 17, 27, 36, 45].map((x) => placed(quayTyre(), [x, QUAY, -20], -90)),
    placed(quayLadder(3.2), [-9, QUAY, -4]),
    ...([[-8, -14], [-8, 5], [-8, 17], [-12, -22], [-12, -30], [10, -19], [20, -19], [32, -19]] as const).map(([x, z]) => placed(mooring(), [x, QUAY, z])),
    placed(shed(), SHED_AT),
    ...MASTS.map(({ at, turn }) => placed(lampMast(), at, turn)),
    placed(container('#7c3426'), [27, QUAY, 11], 3),
    placed(container('#28566b'), [27.3, QUAY + 2.59, 11.1], 2),
    placed(container('#8b8f88'), [27.4, QUAY, 14.2], 1),
    placed(container('#8a6a24'), [35, QUAY, 12], 88),
  ]);
});

const inside = once(shedInside);
function Inside() {
  const geometry = inside();
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[...SHED_AT]} receiveShadow>
      <Surface emissive="#ffb865" emissiveIntensity={0.23} />
    </mesh>
  );
}

/**
 * The whole harbour without the crane: sea, mountains, quays, slip and shed.
 * Six draw calls. A game with a place of its own can build with the same pieces.
 */
export function Harbour() {
  const concrete = ground();
  useEffect(() => () => concrete.dispose(), [concrete]);
  return (
    <>
      <Water />
      <Hills />
      <mesh geometry={concrete} receiveShadow castShadow>
        <CastConcrete />
      </mesh>
      <Model make={yard} mirrored={0.2} />
      <Inside />
      <YardLife />
      <Glow lamps={LAMPS} size={3.4} />
      <Floodlight at={[6.9, QUAY + 8.3, 1.5]} to={[0, 3, -3]} />
    </>
  );
}
