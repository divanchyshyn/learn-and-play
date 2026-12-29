import type { BufferGeometry } from 'three';
import type { ComponentType } from 'react';
import type { Text } from '../language';
import type { View } from '../three/framing';
import type { Pose } from '../three/harbour/places';
import type { Point } from '../three/shapes';
import type { Tone } from '../ui/sound';
import type { PaintId } from './paints';

/** One thing the Workshop sells. */
export interface PartDefinition {
  /** Saved in the progress, so it never changes. English, such as `wheelhouse`. */
  id: string;
  /** As on the price tag: `Styrehus`. */
  name: Text;
  /** Said when it is in place: `Styrehuset er på plass.` */
  done: Text;
  /** Parts that must be mounted first. */
  needs?: readonly string[];
  /** What it is sold as when the price is so many of the same: 8 windows, 5 kr each. Counts from 2 to 10. */
  pieces: { name: Text; counts: readonly number[] };
  /** The second line of a price that is a sum. `Montering` when it is left out. */
  work?: Text;
}

export interface VehicleDefinition {
  /** `Slepebåten`, and with the article in English too: `The tugboat`. */
  title: Text;
  /** Whole sentences, but for the button. Each vehicle leaves in its own way. */
  words: {
    /** With no part mounted: `Bare skroget.` */
    bare: Text;
    /** The button: `Sjøsett`. */
    launch: Text;
    /** On its way: `Slepebåten går ut.` */
    leaving: Text;
    /** From then on: `Slepebåten flyter.` */
    launched: Text;
  };
  /** The paint it has when it leaves the slip. The others can be bought afterwards. */
  paint: PaintId;
  /** Lower is built first. */
  order: number;
  parts: readonly PartDefinition[];
  /** The 3D model, loaded with the scene: `() => import('./model')`. */
  load: () => Promise<{ default: VehicleModel }>;
}

/** How a part looks and how the crane brings it. All places are in the directions of the vehicle. */
export interface PartModel {
  /** Made with `Solid`, already in its place on the vehicle. */
  make: () => BufferGeometry;
  /** Where slings are fastened, on the part itself. Every piece that does not touch the others needs one. */
  hangs: readonly Point[];
  /** For pieces far apart: they hang in a lifting beam, straight down, instead of all from the hook. */
  beam?: boolean;
  /** Offsets from its place, from where it hangs first. The last leg to the place itself is added. Left out: straight down. */
  path?: readonly Point[];
  /** Let go of the part before the last leg, for parts that slide in under the hull. */
  slides?: boolean;
  /** Where to look from while it is mounted: degrees around the vehicle (0 is from its right side, 90 from the front) and above it, and how many metres to show. */
  view?: { around: number; above: number; size?: number };
  /** Lamps that shine when it is mounted. */
  lamps?: readonly { at: Point; colour: string }[];
}

/** How a vehicle leaves the slip, when it does not slide into the sea as a boat does. */
export interface Launch {
  seconds: number;
  /** Where it is, from `builtAt` at 0 to its berth at 1. */
  pose: (time: number, berth: Pose) => Pose;
  /** Played from the start of it. */
  sound?: readonly Tone[];
  /** How the camera sees it while it follows it. */
  view: Omit<View, 'center'>;
}

/** Parts that move while it is launched, such as rotors. They are drawn here instead of with the rest. */
export interface Running {
  parts: readonly string[];
  /** `time` goes from 0 to 1. At 1 everything is where `make` put it. */
  Look: ComponentType<{ time: () => number }>;
}

/**
 * The look of a vehicle: x forwards, y up, z to its right, in metres. It is
 * built on the slip with y = 0 on the cradle, and floats with `waterline` at
 * the surface of the sea.
 */
export interface VehicleModel {
  /** What is there before any part is bought. */
  Body: ComponentType<{ colour?: string }>;
  /** The colour that is painted over when the player buys another. `Body` is then given the new one. */
  painted: string;
  /** Stays on the slip and does not follow it out. */
  cradle: () => BufferGeometry;
  parts: Readonly<Record<string, PartModel>>;
  waterline: number;
  /** Built standing straight, on a cradle that takes up the slope of the slip. */
  level?: boolean;
  /** What it stands on at its berth. The sea is `waterline` above y = 0, so a deck above the sea has a negative one. */
  dock?: () => BufferGeometry;
  launch?: Launch;
  running?: Running;
  /** Length, height and width, for the camera. */
  size: readonly [number, number, number];
}

export function defineVehicle(vehicle: VehicleDefinition): VehicleDefinition {
  return vehicle;
}
