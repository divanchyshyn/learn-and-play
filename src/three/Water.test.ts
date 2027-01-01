import { Layers, PerspectiveCamera, Scene } from 'three';
import type { Camera, Vector2, WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { DETAIL, STAND_IN, UNMIRRORED } from './layers';
import { makeSea } from './Water';

/** Draws so many pictures of the sea, and tells what the camera of the mirror could see in each. */
function mirrors(pictures: number, detail: boolean): { seen: number[]; size: [number, number] } {
  const { water, show } = makeSea(100);
  show(detail);
  water.updateMatrixWorld();
  const camera = new PerspectiveCamera();
  camera.position.set(0, 5, 10);
  camera.layers.enable(UNMIRRORED);
  camera.updateMatrixWorld();
  const seen: number[] = [];
  const gl = {
    getDrawingBufferSize: (size: Vector2) => size.set(801, 600),
    getRenderTarget: () => null,
    setRenderTarget: () => undefined,
    render: (_: Scene, by: Camera) => seen.push(by.layers.mask),
    state: { buffers: { depth: { setMask: () => undefined } } },
    shadowMap: {},
    xr: {},
  } as unknown as WebGLRenderer;
  for (let i = 0; i < pictures; i += 1) Reflect.apply(water.onBeforeRender, water, [gl, new Scene(), camera]);
  const { width, height } = water.getRenderTarget();
  return { seen, size: [width, height] };
}

const sees = (mask: number, layer: number): boolean => Object.assign(new Layers(), { mask }).isEnabled(layer);

it.each([true, false])('mirrors the world in every picture, with the small things only when there is time: %s', (detail) => {
  const { seen } = mirrors(10, detail);
  expect(seen).toHaveLength(10);
  for (const mask of seen) {
    expect([0, UNMIRRORED, DETAIL, STAND_IN].map((layer) => sees(mask, layer))).toEqual([true, false, detail, true]);
  }
});

it('has a mirror with the shape of the picture', () => {
  expect(mirrors(1, true).size).toEqual([401, 300]);
});
