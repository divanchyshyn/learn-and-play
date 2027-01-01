import { describe, expect, it } from 'vitest';
import { alongOf, ROW, SATELLITES, sizeAt, STATION } from './passes';
import type { Pass } from './passes';

const placeOf = ({ near, way }: Pass, along: number): number => Math.hypot(...near.map((v, i) => v + way[i]! * along));

describe('what passes the rocket in space', () => {
  it.each([STATION, ROW, ...SATELLITES].map((pass) => [pass]))('comes from far away, goes by without touching it, and is gone before it comes again', (pass) => {
    expect(pass.every * pass.speed).toBeGreaterThan(pass.reach * 2);
    expect(alongOf(pass, pass.first - 1)).toBeNull();
    let nearest = Infinity;
    for (let time = pass.first; time < pass.first + pass.every; time += 0.1) {
      const along = alongOf(pass, time)!;
      const far = placeOf(pass, along);
      if (sizeAt(pass, along) > 0) nearest = Math.min(nearest, far);
      if (sizeAt(pass, along) === 0) expect(far).toBeGreaterThan(700);
    }
    expect(nearest).toBeGreaterThan(pass === STATION || pass === ROW ? 200 : 40);
  });
});
