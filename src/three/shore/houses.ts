import { BufferAttribute, BufferGeometry, Color } from 'three';
import type { Point } from '../shapes';
import { finish, Solid } from '../solid';
import type { Finish } from '../solid';
import { rises } from './sites';
import type { Site } from './sites';

/** Buildings that are seen across the water: right in size and shape, with few triangles. */

/** Panes of glass, which shine by themselves when somebody is at home. */
export class Panes {
  private readonly at: number[] = [];
  private readonly colours: number[] = [];

  add(corners: readonly [Point, Point, Point, Point], colour: Color): void {
    const [a, b, c, d] = corners;
    for (const corner of [a, b, c, a, c, d]) {
      this.at.push(...corner);
      this.colours.push(colour.r, colour.g, colour.b);
    }
  }

  /** A pane with warm light behind it, or the green light of plants. */
  shine(corners: readonly [Point, Point, Point, Point], light: number, green = false): void {
    this.add(corners, new Color(green ? '#e6c878' : '#ffc27a').multiplyScalar(light));
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.at), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colours), 3));
    return geometry;
  }
}

const WARM = [new Color('#ffb45c').multiplyScalar(1.7), new Color('#ffc98a').multiplyScalar(1.5), new Color('#ff9f47').multiplyScalar(1.5), new Color('#ffdcae').multiplyScalar(1.4)];
const DARK = new Color('#2a3541');

const TRIM = finish.painted('#e6e4dc', 0.15);
const STONE: Finish = { ...finish.painted('#6d6e6c', 0.22), roughness: 0.9 };
const DOOR = finish.painted('#3a2b22', 0.3);
const PILE = finish.painted('#4a4036', 0.8);
const COPPER = finish.painted('#4c6f62', 0.4);

/** Flat faces, each with its corners against the clock as seen from outside. */
function faces(all: readonly (readonly Point[])[]): BufferGeometry {
  const at: number[] = [];
  for (const [first, ...rest] of all) for (let i = 0; i < rest.length - 1; i += 1) at.push(...first!, ...rest[i]!, ...rest[i + 1]!);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The four walls of a box, and its lid. */
const crate = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BufferGeometry => faces([
  [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
  [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
  [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]],
]);

/** Walls with pointed ends. The ridge goes along z. */
function gabled(half: number, long: number, eaves: number, ridge: number): BufferGeometry {
  const [w, d] = [half, long / 2];
  return faces([
    [[-w, 0, d], [w, 0, d], [w, eaves, d], [0, ridge, d], [-w, eaves, d]], [[w, 0, -d], [-w, 0, -d], [-w, eaves, -d], [0, ridge, -d], [w, eaves, -d]],
    [[w, 0, d], [w, 0, -d], [w, eaves, -d], [w, eaves, d]], [[-w, 0, -d], [-w, 0, d], [-w, eaves, d], [-w, eaves, -d]],
  ]);
}

/** Two slopes that reach out over the walls, with a visible edge. */
function roof(half: number, long: number, eaves: number, ridge: number, over = 0.55, thick = 0.24): BufferGeometry {
  const [w, d] = [half + over, long / 2 + over];
  const low = eaves - (over * (ridge - eaves)) / half;
  const all: Point[][] = [];
  for (const way of [1, -1]) {
    const turned = (corners: Point[]): Point[] => (way === 1 ? corners : corners.map(([x, y, z]): Point => [-x, y, z]).reverse());
    all.push(
      turned([[0, ridge + thick, d], [w, low + thick, d], [w, low + thick, -d], [0, ridge + thick, -d]]),
      turned([[0, ridge, d], [w, low, d], [w, low + thick, d], [0, ridge + thick, d]]),
      turned([[w, low, d], [w, low, -d], [w, low + thick, -d], [w, low + thick, d]]),
      turned([[0, ridge + thick, -d], [w, low + thick, -d], [w, low, -d], [0, ridge, -d]]),
    );
  }
  return faces(all);
}

/** Builds with x along the front and z towards the sea, and puts it all in place afterwards. */
class Builder {
  constructor(private readonly solid: Solid, private readonly panes: Panes, private readonly site: Site, private pick = Math.floor(site.seed * 9973)) {}

  add(piece: BufferGeometry, of: Finish): this {
    this.solid.add(piece.rotateY(this.site.turn).translate(this.site.x, this.site.y, this.site.z), of);
    return this;
  }

  /** A number from 0 to 1 that is always the same for this house. */
  chance(): number {
    this.pick = (this.pick * 7919 + 104729) % 15485863;
    return (this.pick % 1000) / 1000;
  }

  /** A window in the front (0), the back (2), the right (1) or the left wall (−1). `out` is how far that wall is from the middle. */
  window(side: -1 | 0 | 1 | 2, along: number, y: number, out: number, wide = 1.15, high = 1.45, lit = 0.5): void {
    const { x, y: floor, z, turn } = this.site;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const at = (u: number, v: number, off: number): Point => {
      const [px, pz] = side === 0 ? [along + u, out + off] : side === 2 ? [along - u, -out - off] : [side * (out + off), along - side * u];
      return [x + px * cos + pz * sin, floor + y + v, z - px * sin + pz * cos];
    };
    const pane = (w: number, h: number, off: number) => [at(-w, -h, off), at(w, -h, off), at(w, h, off), at(-w, h, off)] as const;
    // So far apart that they do not flicker when seen from across the fjord.
    this.solid.add(faces([pane(wide / 2 + 0.17, high / 2 + 0.17, 0.12)]), TRIM);
    const colour = this.chance() < lit ? WARM[Math.floor(this.chance() * WARM.length)]! : DARK;
    this.panes.add(pane(wide / 2, high / 2, 0.24), colour);
  }
}

const spread = (count: number, wide: number): number[] => Array.from({ length: count }, (_, i) => ((i + 0.5) / count - 0.5) * wide);

/** How far along the ridge the chimney is. */
const chimneyAt = ({ seed, gable, deep, wide }: Site): number => (seed - 0.5) * (gable ? deep : wide) * 0.5;
/** The top of the chimney of a house. */
export function chimney(site: Site): Point {
  const [along, turn] = [chimneyAt(site), site.turn + (site.gable ? 0 : Math.PI / 2)];
  return [site.x + Math.sin(turn) * along, site.y + site.high + rises(site) + 1, site.z + Math.cos(turn) * along];
}

/** A house, a wharf house or a barn: walls, a roof, rows of windows, and a chimney. */
function dwelling(to: Builder, site: Site): void {
  const { kind, wide, deep, high, gable, foot, y, colour } = site;
  const [half, long] = gable ? [wide / 2, deep] : [deep / 2, wide];
  const ridge = high + rises(site);
  const way = gable ? 0 : Math.PI / 2;
  to.add(crate(-wide / 2 - 0.12, wide / 2 + 0.12, Math.min(-0.4, foot - y - 2.5), 0.25, -deep / 2 - 0.12, deep / 2 + 0.12), STONE);
  to.add(gabled(half, long, high, ridge).rotateY(way), finish.painted(colour, kind === 'house' ? 0.2 : 0.4));
  to.add(roof(half, long, high, ridge).rotateY(way), finish.painted(site.roof, 0.35));
  const floors = Math.max(1, Math.floor(high / 2.6));
  const lit = site.home ? 2 : kind === 'wharf' ? 0.62 : kind === 'barn' ? 0.25 : 0.5;
  for (let floor = 0; floor < floors; floor += 1) {
    const at = 1.75 + floor * 2.7;
    const front = spread(Math.max(2, Math.round(wide / 2.7)), wide * 0.94);
    front.forEach((along, i) => {
      if (floor === 0 && i === (site.seed < 0.5 ? 0 : front.length - 1)) to.add(crate(along - 0.55, along + 0.55, 0.2, 2.3, deep / 2, deep / 2 + 0.14), DOOR);
      else to.window(0, along, at, deep / 2, undefined, undefined, lit);
      if (site.open) to.window(2, along, at, deep / 2, undefined, undefined, lit);
    });
    if (kind !== 'wharf') for (const side of [-1, 1] as const) for (const along of spread(2, deep * 0.8)) to.window(side, along, at, wide / 2, undefined, undefined, lit * 0.8);
  }
  if (gable) to.window(0, 0, high + rises(site) * 0.3, deep / 2, 1, 1.2, lit);
  if (kind === 'house') {
    const along = chimneyAt(site);
    const height = ridge + 1;
    to.add(crate(-0.4, 0.4, high, height, along - 0.4, along + 0.4).rotateY(way), finish.painted('#8a5a48', 0.4));
  }
}

/** On piles over the water, with doors for the boat. */
function boathouse(to: Builder, site: Site): void {
  const { wide, deep, high, colour } = site;
  const ridge = high + rises(site);
  to.add(crate(-wide / 2 - 1, wide / 2 + 1, -0.3, 0.05, -deep / 2 - 2, deep / 2 + 2.6), finish.timber);
  for (const x of spread(3, wide * 1.3)) for (const z of [deep / 2 + 2.2, 0.5]) to.add(crate(x - 0.16, x + 0.16, -6, -0.1, z - 0.16, z + 0.16), PILE);
  to.add(gabled(wide / 2, deep, high, ridge), finish.painted(colour, 0.35)).add(roof(wide / 2, deep, high, ridge, 0.4), finish.painted(site.roof, 0.4));
  to.add(crate(-1.5, 1.5, 0.05, 2.7, deep / 2, deep / 2 + 0.14), TRIM).add(crate(-1.32, 1.32, 0.05, 2.52, deep / 2 + 0.1, deep / 2 + 0.3), DOOR);
  to.window(0, 0, high + 0.5, deep / 2, 1.2, 1.1, 0.7);
  for (const side of [-1, 1] as const) for (const along of spread(2, deep * 0.7)) to.window(side, along, 1.9, wide / 2, 1.1, 1.1, 0.45);
}

function church(to: Builder, site: Site): void {
  const { wide, deep, high, foot, y } = site;
  const white = finish.painted(site.colour, 0.15);
  const ridge = high + rises(site);
  const tower = 2.6;
  to.add(crate(-wide / 2 - 0.3, wide / 2 + 0.3, Math.min(-0.4, foot - y - 2.5), 0.3, -deep / 2 - 0.3, deep / 2 + 4.6), STONE);
  to.add(gabled(wide / 2, deep, high, ridge), white).add(roof(wide / 2, deep, high, ridge), finish.painted(site.roof, 0.3));
  const front = deep / 2 + 2;
  to.add(crate(-tower, tower, 0, 15.5, front - tower, front + tower), white);
  const top: Point = [0, 26.5, front];
  const [a, b, c, d]: Point[] = [[-tower - 0.3, 15.4, front + tower + 0.3], [tower + 0.3, 15.4, front + tower + 0.3], [tower + 0.3, 15.4, front - tower - 0.3], [-tower - 0.3, 15.4, front - tower - 0.3]];
  to.add(faces([[a!, b!, top], [b!, c!, top], [c!, d!, top], [d!, a!, top]]), COPPER);
  to.add(crate(-0.9, 0.9, 0.3, 3, front + tower, front + tower + 0.15), DOOR);
  for (const height of [5.6, 12.6]) to.window(0, 0, height, front + tower, 1.5, 2.4, 1);
  for (const side of [-1, 1] as const) for (const along of spread(4, deep * 0.9)) to.window(side, along, 4, wide / 2, 1.3, 3.4, 1);
}

function hotel(to: Builder, site: Site): void {
  const { wide, deep, high, foot, y } = site;
  const wall = finish.painted(site.colour, 0.15);
  const slate = finish.painted(site.roof, 0.3);
  const ridge = high + rises(site);
  to.add(crate(-wide / 2 - 0.3, wide / 2 + 0.3, Math.min(-0.4, foot - y - 2.5), 0.3, -deep / 2 - 0.3, deep / 2 + 0.3), STONE);
  to.add(gabled(deep / 2, wide, high, ridge).rotateY(Math.PI / 2), wall).add(roof(deep / 2, wide, high, ridge).rotateY(Math.PI / 2), slate);
  // Two wings with their own gables, and a glass porch between them.
  for (const x of [-wide / 2 + 4.5, wide / 2 - 4.5]) to.add(gabled(4.5, 5, high, high + 3.8).translate(x, 0, deep / 2), wall).add(roof(4.5, 5, high, high + 3.8).translate(x, 0, deep / 2), slate);
  to.add(crate(-7, 7, 0, 3.4, deep / 2, deep / 2 + 3), TRIM);
  for (const along of spread(5, 13.4)) to.window(0, along, 1.8, deep / 2 + 3, 2, 2.2, 1);
  for (let floor = 0; floor < 4; floor += 1) {
    const at = 1.8 + floor * 3;
    for (const x of [-wide / 2 + 4.5, wide / 2 - 4.5]) for (const along of spread(3, 8.4)) to.window(0, x + along, at, deep / 2 + 2.5, 1.2, 1.7, 0.72);
    if (floor > 0) for (const along of spread(7, wide - 18)) to.window(0, along, at + 0.3, deep / 2, 1.2, 1.7, 0.72);
    for (const side of [-1, 1] as const) for (const along of spread(4, deep * 0.9)) to.window(side, along, at, wide / 2, 1.2, 1.7, 0.6);
  }
}

const SHAPES = { house: dwelling, wharf: dwelling, barn: dwelling, boathouse, church, hotel } as const;

/** Builds it where it stands. */
export function raise(solid: Solid, panes: Panes, site: Site): void {
  SHAPES[site.kind](new Builder(solid, panes, site), site);
}
