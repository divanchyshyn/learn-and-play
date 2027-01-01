import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { DoubleSide } from 'three';
import type { BufferGeometry, Vector3 } from 'three';
import { beam, box, rod } from '../../three/shapes';
import { finish, Solid } from '../../three/solid';
import { paint as hull } from '../../three/look';
import { Model } from '../../three/Model';
import { ownShadow } from '../../three/ownShadow';
import type { Point } from '../../three/shapes';
import type { VehicleModel } from '../contract';
import { BEAM, hullPaint, hullShell, shell, WATERLINE } from './hull';
import { BOLLARD_TOPS, bollards, deckhouse, engine, FENDER_TOPS, fenders, fittedHull, funnel, HOUSE, LAMP_TOPS, LAMPS, lamps, MAST, mast, propulsion, radar, rudder, wheelhouse, winch } from './parts';
import { drive } from './sail';

function Body({ colour = hull.hullBlue, far = false }: { colour?: string; far?: boolean }) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const { steel, paint } = useMemo(() => ({ steel: hullShell(), paint: hullPaint('HAVØRN', 'BERGEN', colour, far ? 1024 : 2048) }), [colour, far]);
  useEffect(() => {
    // Drawn again when the font has arrived.
    void document.fonts?.load("600 40px 'Lexend Variable'", 'HAVØRN').then(() => {
      paint.draw();
      invalidate();
    });
    return () => {
      steel.dispose();
      paint.colour.dispose();
      paint.relief.dispose();
    };
  }, [steel, paint, gl, invalidate]);
  return (
    <>
      <mesh ref={ownShadow} geometry={steel} castShadow receiveShadow>
        <meshStandardMaterial map={paint.colour} bumpMap={paint.relief} bumpScale={2.2} roughness={0.36} side={DoubleSide} />
      </mesh>
      <Model make={fittedHull} mirrored={far ? undefined : 0.16} />
    </>
  );
}

/** Where the shell is, and how steep, `h` of the way up at this place along the boat. */
function rests(x: number, h: number): { at: Vector3; steep: number } {
  const s = (x + 8.6) / 17.2;
  const [at, next] = [shell(s, h), shell(s, h + 0.03)];
  return { at, steep: Math.atan2(next.y - at.y, next.z - at.z) };
}

/** The wagon that carries the hull down the slip. */
function cradle(): BufferGeometry {
  const solid = new Solid();
  const green = finish.painted('#3d5a4e', 0.8);
  for (const z of [-1.9, 1.9]) {
    solid.add(beam([-6.4, -0.62, z], [6, -0.62, z], 0.34, 0.3), green);
    for (let x = -5.8; x <= 5.8; x += 1.9) solid.add(rod([x, -0.92, z - 0.09], [x, -0.92, z + 0.09], 0.2, 14), finish.darkSteel);
  }
  for (const x of [-4.6, -1.6, 1.4, 4.4]) {
    solid.add(beam([x, -0.42, -2.7], [x, -0.42, 2.7], 0.3, 0.26), green);
    solid.add(box(0.36, 0.34, 0.9, 0.02).translate(x, -0.14, 0), finish.timber);
    const { at, steep } = rests(x, x > 4 ? 0.3 : 0.12);
    const [reach, height] = [Math.min(at.z + 0.1, 2.6), at.y - 0.16];
    for (const side of [1, -1]) {
      solid.add(beam([x, -0.4, reach * side], [x, height, reach * side], 0.2, 0.2), green);
      solid.add(beam([x, -0.4, (reach - 0.9) * side], [x, height - 0.2, (reach - 0.05) * side], 0.12, 0.12), green);
      solid.add(box(0.9, 0.16, 0.55, 0.02).rotateX(-steep * side).translate(x, at.y - 0.09, (at.z + 0.06) * side), finish.timber);
    }
  }
  return solid.build();
}

/** The same height on both sides, at these places along the boat. */
const corners = (xs: readonly number[], y: number, z: number): Point[] => xs.flatMap((x): Point[] => [[x, y, -z], [x, y, z]]);

const fromAbove = { around: 58, above: 34 };
const fromAft = { around: -32, above: 12 };

export default {
  Body,
  painted: hull.hullBlue,
  cradle,
  wagon: { side: 1.9, from: -6.4, to: 6, wheels: [-5.8, -3.9, -2, -0.1, 1.8, 3.7, 5.6], across: [-4.6, -1.6, 1.4, 4.4] },
  waterline: WATERLINE,
  size: [18.4, 11, BEAM],
  drive,
  parts: {
    engine: { make: engine, hangs: corners([-0.1, 2.3], 2.8, 0.24), view: { around: 60, above: 48, size: 7 } },
    // Lowered behind the stern, and then in under it.
    propeller: { make: propulsion, hangs: [[-7.5, 2.6, 0]], path: [[-4.6, 9, 0], [-4.6, 0, 0]], slides: true, view: { ...fromAft, size: 8 } },
    rudder: { make: rudder, hangs: [[-8.25, 2.5, 0]], path: [[-3, 9, 0], [-3, 0, 0]], slides: true, view: { ...fromAft, size: 8 } },
    bollards: { make: bollards, hangs: BOLLARD_TOPS, beam: true, view: { ...fromAbove, size: 12 } },
    winch: { make: winch, hangs: [...corners([-3.35], 4.28, 0.66), ...corners([-5.1], 4.24, 0.7)], beam: true, view: { around: -35, above: 32, size: 7 } },
    deckhouse: { make: deckhouse, hangs: corners([-1.2, 3], HOUSE.top + 0.1, 1.6), view: { ...fromAbove, above: 22, size: 11 } },
    funnel: { make: funnel, hangs: corners([-0.48], HOUSE.top + 2.46, 0.35), view: { around: -25, above: 16, size: 9 } },
    wheelhouse: { make: wheelhouse, hangs: corners([1, 3.4], MAST.foot, 1.1), view: { ...fromAbove, above: 14, size: 9 } },
    fenders: { make: fenders, hangs: FENDER_TOPS, beam: true, view: { around: 50, above: 10, size: 14 } },
    mast: { make: mast, hangs: [[MAST.x, MAST.top, 0]], view: { ...fromAbove, above: 10, size: 7 } },
    radar: { make: radar, hangs: [[MAST.x, MAST.top + 0.32, 0], [MAST.x + 0.5, MAST.foot + 2, 0]], view: { ...fromAbove, above: 10, size: 7 } },
    lamps: { make: lamps, hangs: LAMP_TOPS, beam: true, view: { ...fromAbove, above: 10, size: 7 }, lamps: LAMPS },
  },
} satisfies VehicleModel as VehicleModel;
