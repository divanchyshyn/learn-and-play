import type { Point } from '../../three';
import { hoseLine, middleOf } from './models';
import type { Board, Link, Way } from './rules';

/** Seconds for one jump, and on a ladder or a hose. */
const jump = (way: Way): number => Math.min(0.28, 1.5 / Math.max(1, way.stops.length - 1));
const RIDE = 1;
const PAUSE = 0.15;

export const seconds = (way: Way, link: Link | undefined): number => jump(way) * (way.stops.length - 1) + (link ? PAUSE + RIDE : 0) + 0.25;

const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0];

/** Where on the hull a crawler is, some seconds into its move. */
export function placeAt(board: Board, way: Way, link: Link | undefined, time: number): Point {
  const points = way.stops.map((square): Point => [...middleOf(board.size, square), 0]);
  const at = time / jump(way);
  const i = Math.floor(at);
  if (i < points.length - 1) return between(points[i]!, points[i + 1]!, at - i);
  const end = points.at(-1)!;
  if (!link) return end;
  const t = Math.min(1, Math.max(0, (time - jump(way) * (points.length - 1) - PAUSE) / RIDE));
  const goal: Point = [...middleOf(board.size, link.to), 0];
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
