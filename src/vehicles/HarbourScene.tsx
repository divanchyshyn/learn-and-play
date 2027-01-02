import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { Group } from 'three';
import { air, Model, moored, Shade, slipHeight, slipTilt } from '../three';
import { useReducedMotion } from '../ui';
import type { InBuild, InHarbour } from './inHarbour';
import { builtAt } from './rigging';
import { InPose, useVehicle, VehicleBody } from './VehicleScene';

/** Rocks a little, as something that floats does. */
export function Floating({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  const calm = useReducedMotion();
  useFrame(({ clock }) => {
    if (calm) return;
    const t = clock.elapsedTime;
    const { swell } = air.now;
    group.current!.rotation.set(Math.sin(t * 0.9) * 0.012 * swell, 0, Math.sin(t * 0.63) * 0.006 * swell);
    group.current!.position.y = Math.sin(t * 0.75) * 0.05 * swell;
  });
  return <group ref={group}>{children}</group>;
}

/** A finished vehicle at its berth. */
export function Afloat({ vehicle, parts, colour, berth }: InHarbour) {
  const model = useVehicle(vehicle);
  return (
    <InPose {...moored(berth, model.waterline)}>
      <Floating>
        <VehicleBody model={model} parts={parts} colour={colour} far />
      </Floating>
    </InPose>
  );
}

/** The vehicle on the slip. */
export function Building({ vehicle, parts }: InBuild) {
  const model = useVehicle(vehicle);
  return (
    <>
      <InPose {...builtAt(model)}>
        <VehicleBody model={model} parts={parts} />
        <Model make={model.cradle} />
      </InPose>
      <Shade position={[0, slipHeight(-4) + 0.03, -4]} tilt={slipTilt} size={[9, 21]} />
    </>
  );
}
