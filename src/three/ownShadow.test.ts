import { Matrix4, Mesh, MeshStandardMaterial } from 'three';
import type { WebGLProgramParametersWithUniforms, WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { ownShadow } from './ownShadow';

/** A mesh, with what WebGL does to it in a picture: `shadows` says whether it is drawn in the shadows first. */
function moving() {
  const mesh = new Mesh(undefined, new MeshStandardMaterial());
  mesh.castShadow = true;
  ownShadow(mesh);
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <shadowmap_vertex>' } as unknown as WebGLProgramParametersWithUniforms;
  mesh.material.onBeforeCompile(shader, {} as WebGLRenderer);
  const draw = (x: number, picture: number, shadows: boolean): number => {
    mesh.position.x = x;
    mesh.updateMatrixWorld();
    const gl = { info: { render: { frame: picture } } };
    if (shadows) Reflect.apply(mesh.onBeforeShadow, mesh, [gl]);
    Reflect.apply(mesh.onBeforeRender, mesh, [gl]);
    return (shader.uniforms.uWhenDrawn!.value as Matrix4).elements[12]!;
  };
  return { draw, shader };
}

it('looks up the shadow from where it was when the shadows were drawn', () => {
  const { draw, shader } = moving();
  expect(shader.vertexShader).toContain('uWhenDrawn * vec4(transformed, 1.0)');
  expect([draw(1, 1, true), draw(2, 2, false), draw(3, 3, true), draw(4, 4, false)]).toEqual([1, 1, 3, 3]);
});

it('looks it up from where it is now when it was outside the last shadows', () => {
  const [one, other] = [moving(), moving()];
  one.draw(1, 11, true);
  other.draw(1, 13, true);
  expect(one.draw(5, 13, false)).toBe(5);
});
