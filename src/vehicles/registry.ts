import type { VehicleDefinition, VehicleModel } from './contract';

export interface VehicleEntry extends VehicleDefinition {
  /** The name of the folder. It is saved in the progress. */
  slug: string;
}

type Modules = Record<string, { default: VehicleDefinition }>;

/** Turns `./tugboat/vehicle.ts` modules into vehicles, in the order they are built. A mistake in the parts stops it at once. */
export function collectVehicles(modules: Modules): VehicleEntry[] {
  return Object.entries(modules)
    .map(([path, module]) => {
      const slug = /([^/]+)\/vehicle\.ts$/.exec(path)?.[1] ?? '';
      if (!/^[a-z][a-z0-9-]*$/.test(slug)) throw new Error(`${path}: name the folder in lower case`);
      const { parts } = module.default;
      const before = new Set<string>();
      for (const { id, needs = [] } of parts) {
        if (before.has(id)) throw new Error(`${slug}: two parts are called ${id}`);
        const missing = needs.find((need) => !before.has(need));
        if (missing) throw new Error(`${slug}: ${id} needs ${missing}, which must come before it in the list`);
        before.add(id);
      }
      return { ...module.default, slug };
    })
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

/** Every folder here with a `vehicle.ts`. Nothing else has to be edited to add a vehicle. */
export const vehicles: readonly VehicleEntry[] = collectVehicles(import.meta.glob<{ default: VehicleDefinition }>('./*/vehicle.ts', { eager: true }));

const loaded = new Map<string, Promise<{ default: VehicleModel }>>();

/** The model of a vehicle. It is fetched once. */
export function loadVehicle(vehicle: VehicleEntry): Promise<{ default: VehicleModel }> {
  let model = loaded.get(vehicle.slug);
  if (!model) {
    model = vehicle.load();
    loaded.set(vehicle.slug, model);
  }
  return model;
}

/** Fetches them while the scene that shows them is fetched too, not after it. What goes wrong is told by the scene. */
export function preloadVehicles(shown: readonly VehicleEntry[]): void {
  for (const vehicle of shown) loadVehicle(vehicle).catch(() => undefined);
}
