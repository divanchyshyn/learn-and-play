import { describe, expect, it } from 'vitest';
import { FURTHEST } from './rules';
import { ballAt, LANDS, SWING } from './motion';

const path = (at: number) => Array.from({ length: 201 }, (_, i) => ballAt(SWING + ((LANDS - SWING) * i) / 200, at));

describe('the flight of the ball', () => {
  const shots = Array.from({ length: FURTHEST }, (_, i) => i + 1);

  it('lands exactly where the maths says', () => {
    for (const at of shots) {
      const [x, y] = ballAt(LANDS, at);
      expect(x).toBeCloseTo(at);
      expect(y).toBeCloseTo(0);
    }
  });

  it('is low: it rises little above where the arm lets go', () => {
    for (const at of shots) {
      const flight = path(at);
      const top = Math.max(...flight.map(([, y]) => y));
      expect(top - flight[0]![1]).toBeLessThan(0.5 + at * 0.06);
    }
  });

  it('comes down steeply, so that a shot 1 m too far does not pass through the boxes', () => {
    for (const at of shots) {
      for (const [x, y] of path(at)) if (y < 2.2) expect(at - x).toBeLessThan(0.5);
    }
  });
});
