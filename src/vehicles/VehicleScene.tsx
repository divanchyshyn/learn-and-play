import { use, useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Glow, Model } from '../three';
import type { Lamp, Pose } from '../three';
import type { VehicleModel } from './contract';
import type { VehicleEntry } from './registry';

const loaded = new Map<string, Promise<{ default: VehicleModel }>>();

/** The model of a vehicle. The scene waits while it loads. */
export function useVehicle(vehicle: VehicleEntry): VehicleModel {
  let model = loaded.get(vehicle.slug);
  if (!model) {
    model = vehicle.load();
    loaded.set(vehicle.slug, model);
  }
  return use(model).default;
}

/** Puts what is inside in the directions of a vehicle: x forwards, y up, z to its right. */
export function InPose({ position, heading, tilt, children }: Pose & { children: ReactNode }) {
  return (
    <group position={[...position]} rotation={[-tilt, (heading * Math.PI) / 180, 0, 'YXZ']}>
      <group rotation={[0, -Math.PI / 2, 0]}>{children}</group>
    </group>
  );
}

/** A vehicle with these parts mounted, in two or three draw calls however many there are. */
export function VehicleBody({ model, parts }: { model: VehicleModel; parts: readonly string[] }) {
  const names = parts.filter((part) => part in model.parts).join(' ');
  const make = useCallback(() => mergeGeometries(names.split(' ').map((part) => model.parts[part]!.make())), [model, names]);
  const lamps = useMemo(() => names.split(' ').flatMap((part): readonly Lamp[] => model.parts[part]?.lamps ?? []), [model, names]);
  return (
    <>
      <model.Body />
      {names && <Model make={make} />}
      {lamps.length > 0 && <Glow lamps={lamps} size={1.3} />}
    </>
  );
}
