import { use, useEffect, useMemo } from 'react';
import { Color, DoubleSide, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three';
import { STAND_IN, UNMIRRORED } from '../layers';
import { Quality } from '../quality';
import { once } from '../once';
import { farSpruce, spruce } from './plants';
import { forest } from './trees';

const trees = once(forest);

const [DARK, LIGHT, YELLOW, RUSSET] = ['#172318', '#2c3a22', '#7d6229', '#5e4120'].map((colour) => new Color(colour)) as [Color, Color, Color, Color];

/** The trees on the slopes. A slow device gets half of them. */
export function Forest() {
  const quality = use(Quality);
  const { parts, shapes, material } = useMemo(() => {
    const [shape, farShape] = [spruce(), farSpruce()];
    const bark = new MeshStandardMaterial({ roughness: 1, side: DoubleSide });
    const at = new Matrix4();
    const colour = new Color();
    const all = trees().flatMap((part) => {
      const mesh = new InstancedMesh(shape, bark, part.length);
      part.forEach(({ x, y, z, tall, yellow, shade }, i) => {
        const wide = tall * (0.85 + shade * 0.4);
        mesh.setMatrixAt(i, at.makeRotationY(shade * 6).scale({ x: wide, y: tall, z: wide } as never).setPosition(x, y - 0.6, z));
        mesh.setColorAt(i, colour.lerpColors(yellow ? RUSSET : DARK, yellow ? YELLOW : LIGHT, shade));
      });
      mesh.layers.set(UNMIRRORED);
      mesh.computeBoundingSphere();
      const mirrored = new InstancedMesh(farShape, bark, part.length);
      mirrored.layers.set(STAND_IN);
      Object.assign(mirrored, { instanceMatrix: mesh.instanceMatrix, instanceColor: mesh.instanceColor, boundingSphere: mesh.boundingSphere });
      return [mesh, mirrored];
    });
    return { parts: all, shapes: [shape, farShape], material: bark };
  }, []);
  useEffect(() => {
    for (const mesh of parts) mesh.count = Math.ceil(mesh.instanceMatrix.count * (quality >= 2 ? 0.5 : 1));
  }, [parts, quality]);
  useEffect(() => () => {
    for (const mesh of parts) mesh.dispose();
    for (const shape of shapes) shape.dispose();
    material.dispose();
  }, [parts, shapes, material]);
  return <>{parts.map((mesh, i) => <primitive key={i} object={mesh} />)}</>;
}
