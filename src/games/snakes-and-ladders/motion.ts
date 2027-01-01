import type { Point } from '../../three';
import { hoseLine, middleOf } from './models';
import type { Board, Link, Way } from './rules';

/** A way that a vehicle drives, and the ladder or hose at the end of it. */
export interface Drive {
  way: Way;
  link?: Link | undefined;
  /** The game shows it: so slowly that every number can be read. */
  slow?: boolean;
}

/** Seconds for one jump, and on a ladder or a hose. */
const jump = ({ way, slow }: Drive): number => {
  const jumps = Math.max(1, way.stops.length - 1);
  return slow ? Math.min(0.7, 4 / jumps) : Math.min(0.28, 1.5 / jumps);
};
const RIDE = 1;
const PAUSE = 0.15;
/** Seconds the engine revs on the spot after a miss. */
export const REVS = 0.7;

/** When it has come to the end of the way, before any ladder or hose. */
export const drives = (drive: Drive): number => jump(drive) * (drive.way.stops.length - 1);
export const seconds = (drive: Drive): number => drives(drive) + (drive.link ? PAUSE + RIDE : 0) + 0.25;

/** How many stops it has reached, and the one it stands on is the first. */
export const reached = (drive: Drive, time: number): number => Math.min(drive.way.stops.length, 1 + Math.floor(time / jump(drive) + 0.35));

const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0];

/** Where on the hull a crawler is, some seconds into its move. */
export function placeAt(board: Board, drive: Drive, time: number): Point {
  const { way: { stops }, link } = drive;
  const point = (square: number): Point => [...middleOf(board.size, square), 0];
  const at = time / jump(drive);
  const i = Math.floor(at);
  if (i < stops.length - 1) {
    // Shown slowly it halts on every number, so that each is counted.
    const t = at - i;
    return between(point(stops[i]!), point(stops[i + 1]!), drive.slow ? Math.min(1, t * 1.6) : t);
  }
  const end = point(stops.at(-1)!);
  if (!link) return end;
  const t = Math.min(1, Math.max(0, (time - drives(drive) - PAUSE) / RIDE));
  const goal = point(link.to);
  const smooth = t * t * (3 - 2 * t);
  if (link.to > link.from) return between(end, goal, smooth);
  // Down it follows the bends of the hose, and gathers speed.
  const line = hoseLine(board.size, link);
  const along = t * t * (line.length - 1);
  const k = Math.min(line.length - 2, Math.floor(along));
  const [x, y] = between(line[k]!, line[k + 1]!, along - k);
  const aside = line[0]![0] - end[0];
  return [x - aside, y, 0];
}
