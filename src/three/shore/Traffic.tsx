import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial, Points, PointsMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../maths';
import { useReducedMotion } from '../../ui/useReducedMotion';
import { DETAIL } from '../layers';
import { bar } from '../shapes';
import { glowTexture } from '../textures';
import { road } from './road';

const CARS = 14;
const PAINTS = ['#8e2f22', '#c9c8c0', '#2b4a66', '#1f2326', '#b9862c', '#5d6b64'];
const LIGHTS = [new Color('#ffe7bd').multiplyScalar(2.2), new Color('#ff2a14').multiplyScalar(1.6)] as const;

/** Cars on the road around the fjord, with their lights on. Two draw calls. */
export function Traffic() {
  const calm = useReducedMotion();
  const made = useMemo(() => {
    const { points, at } = road();
    const rng = createRng('cars');
    const long = at.at(-1)!;
    const cars = Array.from({ length: CARS }, (_, i) => ({ from: ((i + rng.next() * 0.7) / CARS) * long, speed: (i % 2 ? 1 : -1) * (11 + rng.next() * 5) }));
    const shape = mergeGeometries([bar(1.8, 0.85, 4.3).translate(0, 0.75, 0), bar(1.6, 0.65, 2.3).translate(0, 1.45, -0.2)]);
    const material = new MeshStandardMaterial({ roughness: 0.4, metalness: 0.2 });
    const mesh = new InstancedMesh(shape, material, CARS);
    mesh.frustumCulled = false;
    mesh.layers.set(DETAIL);
    cars.forEach((_, i) => mesh.setColorAt(i, new Color(PAINTS[i % PAINTS.length])));
    const spots = new BufferGeometry();
    spots.setAttribute('position', new BufferAttribute(new Float32Array(CARS * 6), 3));
    spots.setAttribute('color', new BufferAttribute(new Float32Array(cars.flatMap(() => LIGHTS.flatMap((colour) => colour.toArray()))), 3));
    const lights = new Points(spots, new PointsMaterial({ map: glowTexture(), size: 5.5, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    lights.frustumCulled = false;
    const matrix = new Matrix4();
    const drive = (time: number): void => {
      const place = spots.getAttribute('position');
      cars.forEach(({ from, speed }, i) => {
        const far = (((from + speed * time) % long) + long) % long;
        let [low, high] = [0, at.length - 1];
        while (high - low > 1) {
          const middle = (low + high) >> 1;
          if (at[middle]! <= far) low = middle;
          else high = middle;
        }
        const [p, q] = [points[low]!, points[high]!];
        const t = (far - at[low]!) / (at[high]! - at[low]!);
        const way = Math.sign(speed);
        const gap = at[high]! - at[low]!;
        const [dx, dz] = [((q[0] - p[0]) / gap) * way, ((q[2] - p[2]) / gap) * way];
        // They keep to the right.
        const [x, y, z] = [p[0] + (q[0] - p[0]) * t - dz * 1.3, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t + dx * 1.3];
        mesh.setMatrixAt(i, matrix.makeRotationY(Math.atan2(dx, dz)).setPosition(x, y, z));
        place.setXYZ(i * 2, x + dx * 2.6, y + 0.8, z + dz * 2.6);
        place.setXYZ(i * 2 + 1, x - dx * 2.6, y + 0.8, z - dz * 2.6);
      });
      mesh.instanceMatrix.needsUpdate = true;
      place.needsUpdate = true;
    };
    drive(0);
    return { mesh, lights, drive, dispose: () => { mesh.dispose(); shape.dispose(); material.dispose(); spots.dispose(); lights.material.dispose(); } };
  }, []);
  useEffect(() => () => made.dispose(), [made]);
  const time = useRef(0);
  useFrame((_, delta) => {
    if (calm) return;
    time.current += Math.min(delta, 0.1);
    made.drive(time.current);
  });
  return <><primitive object={made.mesh} /><primitive object={made.lights} /></>;
}
