import { use, useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Glow, Model } from '../three';
import type { Lamp, Pose } from '../three';
import { simplify } from '../three/simplify';
import type { Trip } from '../driving/trip';
import type { VehicleModel } from './contract';
import type { VehicleEntry } from './registry';
import { repaint } from './repaint';

/** At the base the berths are 40 m away and more, where this is about two pixels. */
const FAR_GRID = 0.11;

/** The waves blur everything smaller than this when it is mirrored. */
const IN_MIRROR = 0.16;

/** In the Workshop its shadow falls a few metres away, and is drawn with about 3 cm to a point. */
const IN_SHADOW = 0.09;

const loaded = new Map<string, Promise<{ default: VehicleModel }>>();

function load(vehicle: VehicleEntry): Promise<{ default: VehicleModel }> {
  let model = loaded.get(vehicle.slug);
  if (!model) {
    model = vehicle.load();
    loaded.set(vehicle.slug, model);
  }
  return model;
}

/** The model of a vehicle. The scene waits while it loads, so put it inside `WithVehicles`. */
export function useVehicle(vehicle: VehicleEntry): VehicleModel {
  return use(load(vehicle)).default;
}

/**
 * Loads these vehicles, all at the same time, before anything inside it is made. Without it React would build the rest of
 * the scene, throw it away when a vehicle has to be waited for, and build it all again, for every vehicle.
 */
export function WithVehicles({ vehicles, children }: { vehicles: readonly VehicleEntry[]; children: ReactNode }) {
  const all = vehicles.map(load);
  for (const one of all) use(one);
  return children;
}

/** Puts what is inside in the directions of a vehicle: x forwards, y up, z to its right. */
export function InPose({ position, heading, tilt, children }: Pose & { children: ReactNode }) {
  return (
    <group position={[...position]} rotation={[-tilt, (heading * Math.PI) / 180, 0, 'YXZ']}>
      <group rotation={[0, -Math.PI / 2, 0]}>{children}</group>
    </group>
  );
}

/**
 * A vehicle with these parts mounted, in two or three draw calls however many there are.
 * `colour` is given when it is painted over. `time` is given while it is launched, and `trip` while the player has it out. `far` is for the base: it stands on
 * its dock, and small things are left out: those smaller than `grid`, in metres.
 */
export function VehicleBody({ model, parts, colour, time, trip, far = false, grid = far ? FAR_GRID : 0 }: { model: VehicleModel; parts: readonly string[]; colour?: string; time?: () => number; trip?: () => Trip; far?: boolean; grid?: number }) {
  const running = time || (trip && model.running?.Live) ? model.running : undefined;
  const names = parts.filter((part) => part in model.parts && !running?.parts.includes(part)).join(' ');
  const make = useCallback(() => {
    const pieces = names.split(' ').map((part) => model.parts[part]!.make()).map((piece) => (colour ? repaint(piece, model.painted, colour) : piece));
    const whole = mergeGeometries(far && model.dock ? [...pieces, model.dock()] : pieces);
    return grid > 0 ? simplify(whole, grid) : whole;
  }, [model, names, colour, far, grid]);
  const lamps = useMemo(() => names.split(' ').flatMap((part): readonly Lamp[] => model.parts[part]?.lamps ?? []), [model, names]);
  return (
    <>
      <model.Body colour={colour} far={far} />
      {names && <Model make={make} mirrored={far ? undefined : IN_MIRROR} shadowed={far || trip ? undefined : IN_SHADOW} />}
      {lamps.length > 0 && <Glow lamps={lamps} size={1.3} />}
      {running && time && <running.Look time={time} />}
      {running?.Live && trip && <running.Live trip={trip} />}
    </>
  );
}
