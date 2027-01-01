import type { BufferGeometry } from 'three';
import type { ComponentType } from 'react';
import type { Hull, HullShape } from '../driving/floating';
import type { Level, Trip } from '../driving/trip';
import type { Place } from '../driving/world';
import type { Text } from '../language';
import type { View } from '../three/framing';
import type { Pose } from '../three/harbour/places';
import type { Point } from '../three/shapes';
import type { EngineKind, Tone } from '../ui/sound';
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

/** What a vehicle runs on, and what is said about it. */
export interface Energy {
  /** `Diesel`. */
  name: Text;
  /** One of them, and more: `liter`, `litres`. It lasts ten seconds at full speed. */
  unit: { one: Text; many: Text };
  /** `Tanken er tom.` */
  empty: Text;
}

/** What the page has to know about taking it out, before the model is loaded. */
export interface Drives extends Energy {
  /** The button that takes it back to its berth for free: `Slep meg hjem`. */
  home: Text;
  /** How it sounds. */
  engine: EngineKind;
  /** What can be found with it, in the order it is shown. */
  places: readonly Place[];
  /** It has a lever for up and down. */
  lever?: 'height' | 'depth';
  /** How high its `pose` is at its berth, when it does not float there. */
  rests?: number;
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
  /** The player can take it out when it is launched. Then the model has a `drive`. */
  drives?: Drives;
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
  /** The same parts while the player has it out: they follow what the engine does. */
  Live?: ComponentType<{ trip: () => Trip }>;
}

/** What the player does with the controls right now. */
export interface Helm {
  /** −1 is all the way to the left, 1 to the right. */
  turn: number;
  /** −1 is back, 0 is stop, 1 is full. */
  throttle: number;
  /** The same to its left, for what balances on its engine. The player has no lever for it. */
  aside?: number;
  /** −1 is down, 1 is up, and 0 stays where it is. */
  lift?: number;
}

/** For what can leave the surface of the sea. */
export interface Flies {
  /** One small step of time up or down. It is kept between the ground and `most` afterwards. */
  rise: (level: Level, hull: Hull, helm: Helm, seconds: number) => Level;
  /** Metres above the sea: the lowest it gets where there is nothing to land on, and the highest. */
  least: number;
  most: number;
  /** What going straight up uses, compared with full throttle. */
  climbs: number;
  /** How many times as much as usual it uses here, for what the player asks. Left out it is always 1. */
  burns?: (level: Level, helm: Helm) => number;
  /** It is a boat when it is down on the sea. */
  floats?: boolean;
  /** It dives instead: so many metres above the bed of the fjord it stops. Its heights are below 0. */
  keel?: number;
  /** And so many metres above its own height it needs, to go under something. */
  tall?: number;
  /** It cannot stop in the air: so many metres ahead it looks for what it has to get over, and how steeply it climbs. */
  looks?: { metres: number; slope: number };
  /** What it does over land. What can stop waits until it is high enough, and lands on the ground. What cannot is kept above everything. */
  land?: 'stops' | 'passes';
  /** It flies high over the mountains, and always this many metres above everything until it lands. */
  over?: number;
  /** So high above the sea space begins, for what can get there. */
  space?: number;
  /** Its computer: what it does of what it is asked to do. */
  guides?: (trip: Trip, helm: Helm) => Helm;
  /** What it does by itself when it has nothing left to run on. This is free. */
  alone: (trip: Trip) => Helm;
}

/** How a vehicle is driven. Pure functions of time, so that they can be tested without a picture. */
export interface Drive {
  shape: HullShape;
  /** One small step of time. What is in the way is taken care of afterwards. */
  step: (hull: Hull, helm: Helm, seconds: number, level: Level) => Hull;
  flies?: Flies;
  /** How it lies in the sea. `calm` is for those who prefer less movement. */
  pose: (hull: Hull, time: number, calm: boolean, level: Level) => Pose;
  /** Metres a second. */
  topSpeed: number;
  /** The camera: metres behind it and above it, and how far ahead of it to look. */
  view: { back: number; up: number; ahead: number };
  /** Where the foam behind it begins, and half its width there. Left out for what does not touch the sea. */
  wake?: { stern: number; wide: number };
}

/** Two long beams on wheels, as far out as `side`, with beams between them at `across`. Everything is along x. */
export interface Wagon {
  side: number;
  from: number;
  to: number;
  wheels: readonly number[];
  across: readonly number[];
  /** Radians the beams slope, when the wagon takes up the slope of the slip. */
  slope?: number;
}

/**
 * The look of a vehicle: x forwards, y up, z to its right, in metres. It is
 * built on the slip with y = 0 on the cradle, and floats with `waterline` at
 * the surface of the sea.
 */
export interface VehicleModel {
  /** What is there before any part is bought. */
  /** With `far` it is only seen from 40 m away and more, and can be simpler. */
  Body: ComponentType<{ colour?: string; far?: boolean }>;
  /** The colour that is painted over when the player buys another. `Body` is then given the new one. */
  painted: string;
  /** Stays on the slip and does not follow it out. */
  cradle: () => BufferGeometry;
  /** The frame of the cradle, so that wheels and bolts can be put on it near by. */
  wagon: Wagon;
  parts: Readonly<Record<string, PartModel>>;
  waterline: number;
  /** Built standing straight, on a cradle that takes up the slope of the slip. */
  level?: boolean;
  /** What it stands on at its berth. The sea is `waterline` above y = 0, so a deck above the sea has a negative one. */
  dock?: () => BufferGeometry;
  launch?: Launch;
  running?: Running;
  /** Without it, it only lies at its berth. `vehicle.ts` says so too, with `drives`. */
  drive?: Drive;
  /** Length, height and width, for the camera. */
  size: readonly [number, number, number];
}

export function defineVehicle(vehicle: VehicleDefinition): VehicleDefinition {
  return vehicle;
}
