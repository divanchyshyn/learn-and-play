import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FrameMeter, pixelRatio, SHARPNESS } from './frameRate';
import { framing } from './framing';

describe('framing', () => {
  it.each([375 / 400, 16 / 9, 3])('keeps the whole box in a picture of shape %d, and fills it', (aspect) => {
    const size = [10, 3, 2] as const;
    const { position, target } = framing({ size, center: [1, 2, 0], around: 40, above: 25, margin: 1 }, 35, aspect);
    const camera = new PerspectiveCamera(35, aspect);
    camera.position.copy(position);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const edges = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => {
      const corner = new Vector3((x * size[0]) / 2 + 1, (y * size[1]) / 2 + 2, (z * size[2]) / 2).project(camera);
      return Math.max(Math.abs(corner.x), Math.abs(corner.y));
    })));
    expect(Math.max(...edges)).toBeCloseTo(1, 3);
  });
});

describe('sharpness', () => {
  /** Seconds until the meter asks for less, or null. */
  const run = (rate: number, seconds: number, pauseAt?: number): number | null => {
    const meter = new FrameMeter();
    for (let t = 0; t < seconds * 1000; t += 1000 / rate) {
      if (meter.push(pauseAt !== undefined && t > pauseAt ? t + 60_000 : t)) return t / 1000;
    }
    return null;
  };

  it('goes down when the frame rate stays low, after the warm-up', () => {
    expect(run(25, 10)).toBeGreaterThan(3);
  });

  it('stays when it is quick, or only paused', () => {
    expect(run(60, 20)).toBeNull();
    expect(run(60, 20, 5000)).toBeNull();
  });

  it('never draws more pixels than anyone can see', () => {
    expect(pixelRatio(3, SHARPNESS[0])).toBe(1.75);
    expect(pixelRatio(1, SHARPNESS[1])).toBe(0.85);
  });
});
