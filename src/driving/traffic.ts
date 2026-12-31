import { shore } from '../three/harbour/places';
import type { Round } from './world';

/** Boats that go about their own business in the fjord. They wait for whoever is in their way. */

export interface Course {
  kind: 'ferry' | 'fishing' | 'sailing';
  /** Metres from one end to the other, or once around. */
  length: number;
  /** Back and forth between two quays, and not round and round. */
  shuttles: boolean;
  /** Metres a second. */
  speed: number;
  /** Half its length, half its width, and how high it is. */
  half: number;
  wide: number;
  top: number;
  /** Where it is when it starts, in metres. */
  starts: number;
  /** x and z for each `STEP_M` metres. */
  line: readonly (readonly [number, number])[];
}

const STEP_M = 2;
/** The same line with points that are equally far apart. */
function evenly(at: (t: number) => readonly [number, number]): { length: number; line: (readonly [number, number])[] } {
  const fine = Array.from({ length: 801 }, (_, i) => at(i / 800));
  const gone = [0];
  fine.slice(1).forEach(([x, z], i) => gone.push(gone[i]! + Math.hypot(x - fine[i]![0], z - fine[i]![1])));
  const length = gone.at(-1)!;
  const count = Math.round(length / STEP_M);
  let k = 0;
  const line = Array.from({ length: count + 1 }, (_, i) => {
    const want = (length * i) / count;
    while (k < 799 && gone[k + 1]! < want) k += 1;
    const f = (want - gone[k]!) / Math.max(1e-9, gone[k + 1]! - gone[k]!);
    return [fine[k]![0] + (fine[k + 1]![0] - fine[k]![0]) * f, fine[k]![1] + (fine[k + 1]![1] - fine[k]![1]) * f] as const;
  });
  return { length: count * STEP_M, line };
}

const quay = (degrees: number, out: number): readonly [number, number] => {
  const angle = (degrees * Math.PI) / 180;
  const far = shore(angle) - out;
  return [Math.cos(angle) * far, -Math.sin(angle) * far];
};
/** The ferry quays, in the town and in the fishing village. */
export const FERRY_QUAYS = [quay(42.4, 24), quay(88, 24)] as const;
/** A bend out into the fjord, clear of the land between them and of the wreck. */
const crossing = (t: number): readonly [number, number] => {
  const [[ax, az], [bx, bz]] = FERRY_QUAYS;
  const [cx, cz] = [96, -146];
  const [a, b, c] = [(1 - t) ** 2, t ** 2, 2 * t * (1 - t)];
  return [a * ax + b * bx + c * cx, a * az + b * bz + c * cz];
};
const round = (x: number, z: number, wide: number, deep: number, way: 1 | -1) => (t: number): readonly [number, number] =>
  [x + Math.cos(way * t * Math.PI * 2) * wide, z + Math.sin(way * t * Math.PI * 2) * deep];

export const COURSES: readonly Course[] = [
  { kind: 'ferry', ...evenly(crossing), shuttles: true, speed: 4.6, half: 17, wide: 4.8, top: 11, starts: 70 },
  { kind: 'fishing', ...evenly(round(-75, 197, 90, 44, 1)), shuttles: false, speed: 2.6, half: 7.4, wide: 3, top: 8, starts: 40 },
  { kind: 'fishing', ...evenly(round(206, -74, 42, 44, -1)), shuttles: false, speed: 2.2, half: 7.4, wide: 3, top: 8, starts: 150 },
  { kind: 'sailing', ...evenly(round(-170, -148, 35, 56, 1)), shuttles: false, speed: 1.8, half: 6, wide: 2.2, top: 15, starts: 60 },
];

export interface Vessel {
  /** How far along its course it is. */
  at: number;
  /** Metres a second. */
  speed: number;
  way: 1 | -1;
  /** Seconds it has lain still, for passengers or because something is in its way. */
  waits: number;
  /** Something is in its way. */
  held: boolean;
}
export const newTraffic = (): Vessel[] => COURSES.map(({ starts }) => ({ at: starts, speed: 0, way: 1, waits: 0, held: false }));

/** Where something on this course is after so many metres. `heading` is 0 towards +z, and points to the end of the course. */
export function courseAt({ line, length, shuttles }: Course, metres: number): { x: number; z: number; heading: number } {
  const count = line.length - 1;
  const within = shuttles ? Math.max(0, Math.min(length, metres)) : ((metres % length) + length) % length;
  const i = Math.min(count - 1, Math.floor(within / STEP_M));
  const f = within / STEP_M - i;
  const [[x0, z0], [x1, z1]] = [line[i]!, line[i + 1]!];
  // The heading goes evenly from one piece of the line to the next.
  const next = line[i + 2] ?? (shuttles ? [2 * x1 - x0, 2 * z1 - z0] as const : line[1]!);
  const [dx, dz] = [(x1 - x0) * (1 - f) + (next[0] - x1) * f, (z1 - z0) * (1 - f) + (next[1] - z1) * f];
  return { x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, heading: Math.atan2(dx, dz) };
}

/** Seconds at a quay. */
const BOARDS = 14;
/** Metres it keeps clear of others, and how far ahead it looks besides what it needs to stop. */
const CLEAR = 4;
const LOOKS = 16;
const [GAINS, BRAKES] = [0.45, 1.4];
/** So long it waits before it goes back again, if it can. */
const PATIENCE = 25;

function isBlocked(course: Course, { at, speed }: Vessel, way: 1 | -1, others: readonly Round[]): boolean {
  if (others.length === 0) return false;
  const far = course.half + LOOKS + speed ** 2 / (2 * BRAKES);
  for (let ahead = course.half * 0.5; ahead <= far; ahead += 5) {
    const { x, z } = courseAt(course, at + way * ahead);
    if (others.some((one) => Math.hypot(one.x - x, one.z - z) < one.radius + course.wide + CLEAR)) return true;
  }
  return false;
}

/** Lets `seconds` pass for one of them. `others` are in its way if they are ahead. */
export function sail(course: Course, vessel: Vessel, others: readonly Round[], seconds: number): Vessel {
  const { x, z } = courseAt(course, vessel.at);
  const near = others.filter((one) => Math.hypot(one.x - x, one.z - z) < course.half + LOOKS + 30);
  let { way } = vessel;
  const left = way === 1 ? course.length - vessel.at : vessel.at;
  const arrived = course.shuttles && left < 0.05;
  if (arrived) {
    if (vessel.waits < BOARDS) return { ...vessel, speed: 0, waits: vessel.waits + seconds, held: false };
    way = way === 1 ? -1 : 1;
    if (isBlocked(course, vessel, way, near)) return { ...vessel, speed: 0, waits: vessel.waits + seconds, held: true };
    return { ...vessel, way, speed: 0, waits: 0, held: false };
  }
  const held = isBlocked(course, vessel, way, near);
  if (held && vessel.speed === 0) {
    const turns = course.shuttles && vessel.waits > PATIENCE && !isBlocked(course, vessel, way === 1 ? -1 : 1, near);
    return turns ? { ...vessel, way: way === 1 ? -1 : 1, waits: 0, held: false } : { ...vessel, waits: vessel.waits + seconds, held };
  }
  // It slows down before a quay.
  const most = held ? 0 : course.shuttles ? Math.min(course.speed, Math.sqrt(2 * 0.4 * left) + 0.08) : course.speed;
  const speed = vessel.speed < most ? Math.min(most, vessel.speed + GAINS * seconds) : Math.max(most, vessel.speed - BRAKES * seconds);
  const gone = vessel.at + way * speed * seconds;
  return { at: course.shuttles ? Math.max(0, Math.min(course.length, gone)) : (gone + course.length) % course.length, speed, way, waits: 0, held };
}

/** Its hull as round things in a row, for what must not go through it. */
export function roundsOfVessel(course: Course, at: number): Round[] {
  const { x, z, heading } = courseAt(course, at);
  const count = Math.max(2, Math.ceil((course.half * 2) / (course.wide * 1.5)));
  return Array.from({ length: count }, (_, i) => {
    const ahead = (course.half - course.wide) * ((2 * i) / (count - 1) - 1);
    return { x: x + Math.sin(heading) * ahead, z: z + Math.cos(heading) * ahead, radius: course.wide, top: course.top };
  });
}
