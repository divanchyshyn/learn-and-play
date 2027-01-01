import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { distantBoat } from '../harbour/fishingBoat';
import type { Lamp } from '../harbour/Lamps';
import { QUAY } from '../harbour/places';
import { bar, box, rod } from '../shapes';
import { Panes } from '../shore/houses';
import { birch } from '../shore/plants';
import { finish, Solid } from '../solid';
import { TRAWLER } from './places';
import type { Built } from './quarter';
import { HAIR, LIFT, LISTEN, person, SIGNAL, standing, TALK } from '../life/people';
import type { Look, Pose } from '../life/people';
import { cat as realCat, gull } from '../life/resting';
import { boxOfFish, bench, bicycle, buoys, cat, catchBoxes, festoon, flag, planter, pots, restingGull, streetLamp, tub } from './things';

/** Where the snack bar is on the quay, and which way it faces: towards the camera of the base. */
const KIOSK = { x: 25.5, z: 17.5, turn: (-32 * Math.PI) / 180 } as const;

/**
 * What makes the yard a place where people work and take a break. It keeps clear of the games, the slip and the crane.
 * `near` is for the Workshop, where the player can zoom in on those around the slip.
 */
export function yardLife(near = false): Built {
  const [solid, panes, pieces, small, lamps, bulbs] = [new Solid(), new Panes(), [] as BufferGeometry[], [] as BufferGeometry[], [] as Lamp[], [] as Lamp[]];
  const floor = QUAY;
  const put = (piece: BufferGeometry, x: number, z: number, turn = 0, y = floor) => small.push(piece.rotateY(turn).translate(x, y, z));

  // A snack bar with an open hatch, a striped awning and a bench.
  const { x, z, turn } = KIOSK;
  const own = new Solid();
  own.add(box(3.8, 2.5, 2.3, 0.05).translate(0, 1.35, 0), finish.painted('#1f5140', 0.25)).add(box(4.3, 0.14, 2.8, 0.03).translate(0, 2.68, 0), finish.painted('#33383a', 0.3)).add(box(3.2, 0.1, 0.5, 0.02).translate(0, 1.06, 1.35), finish.timber);
  for (let i = 0; i < 8; i += 1) own.add(bar(0.45, 0.04, 1.3).rotateX(0.35).translate((i - 3.5) * 0.45, 2.38, 1.7), finish.painted(i % 2 ? '#e6e4dc' : '#a5301e', 0.1));
  put(own.build(), x, z, turn);
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const at = (u: number, y: number, out: number): readonly [number, number, number] => [x + u * cos + out * sin, floor + y, z - u * sin + out * cos];
  panes.shine([at(-1.5, 1.12, 1.17), at(1.5, 1.12, 1.17), at(1.5, 2.2, 1.17), at(-1.5, 2.2, 1.17)], 1.5);
  put(bench(), ...([at(3.6, 0, 1.2)[0], at(3.6, 0, 1.2)[2]] as const), turn);
  put(standing('#2f5f7c', false, HAIR), at(-0.5, 0, 2.6)[0], at(-0.5, 0, 2.6)[2], turn + Math.PI);
  put(standing('#6b3d63', false, HAIR), at(0.6, 0, 2.9)[0], at(0.6, 0, 2.9)[2], turn + 2.5);

  // Small birches in tubs.
  for (const [tx, tz, tall] of [[18.6, 13.6, 3.6], [21, 21.6, 4], [32.5, 8, 3.4]] as const) {
    put(tub(), tx, tz, turn);
    put(birch(tall, `tub ${tx}`), tx, tz, 0, floor + 0.8);
  }

  // Gear along the edge where the fishing boat lies.
  put(pots(), -7.4, -10.4, 0.2);
  put(pots(), -7.6, -13.6, -0.1);
  put(buoys(), -7.2, -7.6);
  put(near ? boxOfFish() : catchBoxes(), -7.5, 0.4, 0.1);
  put(catchBoxes(), 38, -17.6, 1.5);
  put(pots(), 44, -17.4, 1.4);
  put(buoys(), 47.5, -17.6);
  put(flag(7.5, 2.6), -6.1, -31);

  // Strings of lights from mast to mast, and along the north quay.
  const [first, second]: [readonly [number, number, number], readonly [number, number, number]] = [[19, floor + 6.4, 12], at(-1.8, 2.75, 0)];
  festoon(solid, bulbs, first, second, 0.5, 1.2);
  festoon(solid, bulbs, at(1.8, 2.75, 0), [34, floor + 5, 23], 0.6, 1.2);
  solid.add(rod([34, floor, 23], [34, floor + 5, 23], 0.07, 6), finish.darkSteel);
  const posts = [18.6, 28, 37.5, 47, 56.5, 66] as const;
  posts.forEach((px, i) => {
    solid.add(rod([px, floor, -18.6], [px, floor + 4.6, -18.6], 0.07, 6), finish.darkSteel);
    if (i) festoon(solid, bulbs, [posts[i - 1]!, floor + 4.6, -18.6], [px, floor + 4.6, -18.6], 0.6, 1.5);
  });

  // Over the yard from mast to mast, and old lamps along the edge.
  festoon(solid, bulbs, [7, floor + 7.6, 1.5], [19, floor + 7.6, 12], 1.3, 0.9);
  for (const [lx, lz] of [[-8.1, -17.5], [-5.6, -21.4]] as const) {
    put(streetLamp(), lx, lz);
    lamps.push({ at: [lx, floor + 3.9, lz], colour: '#ffbf78' });
  }

  // Worn paint on the ground: a lane for the forklift, and hatching where the crane swings.
  const [yellowPaint, whitePaint] = [{ ...finish.painted('#b98a2a', 0.8), roughness: 0.9 }, { ...finish.painted('#b9b6ab', 0.8), roughness: 0.9 }];
  for (const pz of [2.2, 4]) for (let px = 6.4; px < 19; px += 1.7) solid.add(bar(1.2, 0.012, 0.13).translate(px, floor + 0.008, pz), whitePaint);
  for (let i = 0; i < 9; i += 1) solid.add(bar(0.16, 0.012, 1.5).rotateY(-0.7).translate(8.6 + i * 1.15, floor + 0.008, -1.3), yellowPaint);
  for (const pz of [-0.65, -1.95]) solid.add(bar(10.6, 0.012, 0.12).translate(13.2, floor + 0.008, pz), yellowPaint);

  put(planter(), 5.6, 8.9, 0.2);
  put(planter(), 14.9, 11.2, turn);
  put(planter(), 5.4, 22.3);
  put(planter(), 14.6, 22.4, 0.1);
  put(bicycle('#8f2a20'), 11.6, 9.9, -0.5);
  put(bench(), 4.9, 11.6, -Math.PI / 2 + 0.3);
  put(near ? realCat() : cat(), -6.5, 4.6, -0.5, floor + 1.16);
  // One gull on each bollard that is free.
  for (const [gx, gz, look] of [[-8, 5, 1.2], [-8, -14, -2], [-12, -22, 2.6], [20, -19, 0.6]] as const) put(near && gx === -8 ? gull() : restingGull(), gx, gz, look, floor + 0.6);

  // People at work: one waves to the crane, two talk by the boat, one sorts the catch.
  const worker = (look: Look, pose: Pose) => (near ? person(look, pose) : standing(look.jacket, pose === SIGNAL));
  const yardWear = { bands: true, helmet: '#e8e6de' };
  put(worker({ ...yardWear, jacket: '#d9661f' }, SIGNAL), 5.9, -1.4, -2.2);
  put(worker({ ...yardWear, jacket: '#d9661f', skin: '#7d5238', hair: '#17120f' }, LISTEN), 6.4, 3.2, -1.7);
  put(worker({ ...yardWear, jacket: '#c8b32a', beard: true, hair: '#6b4a2c' }, TALK), 7.4, 3.9, -2.6);
  put(worker({ jacket: '#2f6f86', helmet: '#e8e6de', hair: '#8a5a30', long: true, skin: '#d2a083' }, LIFT), -6.55, 0.9, -2.0);
  put(standing('#d9661f'), 40, -16.4, 2.6);

  // A larger fishing boat at the north quay.
  const { x: bx, z: bz, scale } = TRAWLER;
  pieces.push(distantBoat(0.13).scale(scale, scale, scale).rotateY(Math.PI).translate(bx, 0, bz));
  lamps.push({ at: [bx - 1, 7.7, bz], colour: '#fff0d2' });
  return { solid: mergeGeometries(pieces), small: mergeGeometries([solid.build(), ...small]), panes: panes.build(), lamps, bulbs };
}
