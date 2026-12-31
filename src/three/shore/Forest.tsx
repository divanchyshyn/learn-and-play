import { use, useEffect, useMemo } from 'react';
import { Color, ConeGeometry, DoubleSide, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Quality } from '../quality';
import { forest } from './trees';

/** Three rings of branches with ragged ends, one metre tall together. */
function spruce(): BufferGeometry {
  const ring = (radius: number, from: number, to: number, turn: number): BufferGeometry => {
    const cone = new ConeGeometry(radius, to - from, 8, 1, true).rotateY(turn).translate(0, (from + to) / 2, 0);
    const at = cone.getAttribute('position');
    for (let i = 0; i < at.count; i += 1) {
      // Every other branch is shorter, and hangs less.
      if (at.getY(i) < from + 0.01 && Math.round(((Math.atan2(at.getZ(i), at.getX(i)) + turn) / Math.PI) * 4) % 2 !== 0) at.setXYZ(i, at.getX(i) * 0.62, at.getY(i) + 0.07, at.getZ(i) * 0.62);
    }
    return cone;
  };
  const whole = mergeGeometries([ring(0.2, 0.05, 0.55, 0), ring(0.155, 0.3, 0.78, 0.4), ring(0.1, 0.55, 1, 0.1)]).toNonIndexed();
  whole.computeVertexNormals();
  return whole;
}
const [DARK, LIGHT, YELLOW, RUSSET] = ['#172318', '#2c3a22', '#7d6229', '#5e4120'].map((colour) => new Color(colour)) as [Color, Color, Color, Color];

/** The trees on the slopes. A slow device gets half of them. */
export function Forest() {
  const quality = use(Quality);
  const { parts, geometry, material } = useMemo(() => {
    const shape = spruce();
    const bark = new MeshStandardMaterial({ roughness: 1, side: DoubleSide });
    const at = new Matrix4();
    const colour = new Color();
    const all = forest().map((trees) => {
      const mesh = new InstancedMesh(shape, bark, trees.length);
      trees.forEach(({ x, y, z, tall, yellow, shade }, i) => {
        const wide = tall * (0.85 + shade * 0.4);
        mesh.setMatrixAt(i, at.makeRotationY(shade * 6).scale({ x: wide, y: tall, z: wide } as never).setPosition(x, y - 0.6, z));
        mesh.setColorAt(i, colour.lerpColors(yellow ? RUSSET : DARK, yellow ? YELLOW : LIGHT, shade));
      });
      mesh.computeBoundingSphere();
      return mesh;
    });
    return { parts: all, geometry: shape, material: bark };
  }, []);
  useEffect(() => {
    for (const mesh of parts) mesh.count = Math.ceil(mesh.instanceMatrix.count * (quality >= 2 ? 0.5 : 1));
  }, [parts, quality]);
  useEffect(() => () => {
    for (const mesh of parts) mesh.dispose();
    geometry.dispose();
    material.dispose();
  }, [parts, geometry, material]);
  return <>{parts.map((mesh, i) => <primitive key={i} object={mesh} />)}</>;
}
