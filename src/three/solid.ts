import { BufferAttribute, BufferGeometry, Color } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** What something is made of. All of them share one material, so a whole crane is one draw call. */
export interface Finish {
  colour: string;
  roughness: number;
  metalness: number;
  /** 0 is new, 1 has dirt, streaks and rust. */
  wear: number;
}

const painted = (colour: string, wear = 0.4): Finish => ({ colour, roughness: 0.42, metalness: 0, wear });

export const finish = {
  painted,
  steel: { colour: '#9ba3a6', roughness: 0.42, metalness: 0.9, wear: 0.35 },
  darkSteel: { colour: '#4a5054', roughness: 0.5, metalness: 0.8, wear: 0.5 },
  bronze: { colour: '#b98a4a', roughness: 0.3, metalness: 1, wear: 0.15 },
  rubber: { colour: '#1b1d1e', roughness: 0.85, metalness: 0, wear: 0.35 },
  glass: { colour: '#3a4a52', roughness: 0.05, metalness: 0.75, wear: 0 },
  timber: { colour: '#8a6d4c', roughness: 0.85, metalness: 0, wear: 0.7 },
  rope: { colour: '#a89873', roughness: 0.95, metalness: 0, wear: 0.4 },
} satisfies Record<string, Finish | typeof painted>;

/** Collects pieces with their finishes and welds them into one geometry for `Surface`. */
export class Solid {
  private readonly pieces: BufferGeometry[] = [];

  /** `tint` gives a colour of its own to every corner, for fur and skin. */
  add(piece: BufferGeometry, { colour, roughness, metalness, wear }: Finish, tint?: (x: number, y: number, z: number) => Color): this {
    const place = piece.getAttribute('position');
    const count = place.count;
    const plain = new BufferGeometry();
    plain.setAttribute('position', place);
    plain.setAttribute('normal', piece.getAttribute('normal'));
    const plainColour = new Color(colour);
    const colours = new Float32Array(count * 3);
    const finishes = new Float32Array(count * 3);
    const { r, g, b } = plainColour;
    for (let i = 0, k = 0; i < count; i += 1, k += 3) {
      const own = tint?.(place.getX(i), place.getY(i), place.getZ(i));
      colours[k] = own ? own.r : r;
      colours[k + 1] = own ? own.g : g;
      colours[k + 2] = own ? own.b : b;
      finishes[k] = roughness;
      finishes[k + 1] = metalness;
      finishes[k + 2] = wear;
    }
    plain.setAttribute('color', new BufferAttribute(colours, 3));
    plain.setAttribute('finish', new BufferAttribute(finishes, 3));
    plain.setIndex(piece.index ?? Array.from({ length: count }, (_, i) => i));
    this.pieces.push(plain);
    return this;
  }

  /** Something that another `Solid` has built. */
  join(built: BufferGeometry): this {
    this.pieces.push(built);
    return this;
  }

  build(): BufferGeometry {
    const whole = mergeGeometries(this.pieces);
    this.pieces.length = 0;
    return whole;
  }
}
