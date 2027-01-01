import { Matrix4 } from 'three';
import type { Material, Mesh } from 'three';
import { swapForShadow } from './lightShadow';

/** The picture in which the shadows were last drawn. */
let latest = -1;

const VERTEX = /* glsl */ `
#ifdef USE_SHADOWMAP
worldPosition = uWhenDrawn * vec4(transformed, 1.0);
#endif
#include <shadowmap_vertex>
`;

/** So that a mesh that is put in the scene again is not changed twice. */
const done = new WeakSet<Mesh>();

/**
 * Shadows are not drawn in every picture (`StillShadows`), but what moves has a new place in each. It would then lie
 * a little beside its own shadow in some of them, and flicker. This makes it look up its shadow from where it was when
 * the shadows were drawn, so that they follow it. Use it as the `ref` of a mesh that moves and has a lit material of
 * its own. `Model` does it by itself.
 */
export function ownShadow(mesh: Mesh | null): void {
  if (!mesh || done.has(mesh)) return;
  done.add(mesh);
  const whenDrawn = new Matrix4();
  let drawn = -1;
  const material = mesh.material as Material;
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.uWhenDrawn = { value: whenDrawn };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uWhenDrawn;')
      .replace('#include <shadowmap_vertex>', VERTEX);
  };
  material.customProgramCacheKey = () => `${key} own shadow`;
  mesh.onBeforeShadow = (renderer) => {
    drawn = latest = renderer.info.render.frame;
    whenDrawn.copy(mesh.matrixWorld);
  };
  swapForShadow(mesh);
  mesh.onBeforeRender = () => {
    // It casts none, or was outside the shadows.
    if (drawn !== latest || !mesh.castShadow) whenDrawn.copy(mesh.matrixWorld);
  };
}
