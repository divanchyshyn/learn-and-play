import type { Progress } from '../progress';
import { paintOf } from './paints';
import { vehicles } from './registry';
import type { VehicleEntry } from './registry';

export interface InBuild {
  vehicle: VehicleEntry;
  parts: readonly string[];
}
export interface InHarbour extends InBuild {
  /** When it is painted over. */
  colour?: string;
  berth: number;
}

/** What the player has: the finished vehicles at their berths, and the one on the slip. */
export function inHarbour(built: Progress['vehicles']): { afloat: InHarbour[]; building: InBuild | null } {
  const next = vehicles.find(({ slug }) => !built[slug]?.launched);
  return {
    building: next ? { vehicle: next, parts: built[next.slug]?.parts ?? [] } : null,
    afloat: vehicles.flatMap((vehicle, berth) => {
      const { launched, parts, paint } = built[vehicle.slug] ?? {};
      return launched && parts ? [{ vehicle, parts, colour: paintOf(paint)?.colour, berth }] : [];
    }),
  };
}
