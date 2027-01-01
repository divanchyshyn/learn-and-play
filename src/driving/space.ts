/** What the picture needs to know about the way to space. Pure numbers, without 3D. */

/** Between these heights the painted Earth takes over from the fjord, high above the clouds. */
const TAKES_OVER = [420, 1100] as const;
/** In radii of the Earth, how high it looks to be in space. Much more than it is, so that the Earth is round on a phone too. */
const LOOKS_LIKE = 0.42;

const soft = (value: number, from: number, to: number): number => {
  const much = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return much * much * (3 - 2 * much);
};

/** How much of the fjord is gone, from 0 to 1. */
export const isGone = (y: number): number => soft(y, ...TAKES_OVER);
/** How much of the way to space this is, from 0 to 1, and a little more further out. */
export const wayUp = (y: number, space: number): number => Math.min(1.6, Math.max(0, (y - TAKES_OVER[0]) / (space - TAKES_OVER[0])));
/** How high above the Earth the picture is drawn from, in radii of it. */
export const heightOver = (way: number): number => 0.0006 + LOOKS_LIKE * way ** 1.7;
/** The camera looks further down and sees more, the higher it is: radians and degrees to add. */
export const cameraUp = (way: number): { raise: number; wider: number } => {
  const much = soft(way, 0.05, 0.9);
  return { raise: 0.58 * much, wider: 15 * much };
};
/** How thick the air is, from 1 at the sea to 0. */
export const airAt = (way: number): number => 1 - soft(way, 0.1, 0.75);
/** The northern lights hang from so far below where space begins to so far above it, and so many metres away. */
const [CURTAIN_FROM, CURTAIN_TO, CURTAIN_FAR] = [-100, 1750, 1000];
/** How much of them is seen from here, from 0 to 1, and how steeply one looks up at their lower and upper edge. */
export const curtain = (y: number, space: number): readonly [much: number, from: number, to: number] => [
  soft(y - space, -6500, -2500) * (1 - soft(y - space, 3000, 4600)),
  (space + CURTAIN_FROM - y) / CURTAIN_FAR,
  (space + CURTAIN_TO - y) / CURTAIN_FAR,
];
/** Metres from here to something that way, as a heading in degrees, and so many degrees up. */
export function toward(heading: number, up: number, far = 1): readonly [x: number, y: number, z: number] {
  const [a, b] = [(heading * Math.PI) / 180, (up * Math.PI) / 180];
  return [Math.sin(a) * Math.cos(b) * far, Math.sin(b) * far, Math.cos(a) * Math.cos(b) * far];
}
