import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferAttribute, Color, MeshStandardMaterial, Points, PointsMaterial, BufferGeometry } from 'three';
import { createRng } from '../../maths';
import { useLook } from '../LookContext';
import { skin } from '../shapes';
import { glowTexture, noiseTexture, tilingNoise } from '../textures';

const SIZE = 128;

/** Mountains around a fjord: forest below, rock above, and snow at the top. */
function land(): BufferGeometry {
  const broad = tilingNoise(SIZE, 5, 5, 'hills', true);
  const height = (x: number, y: number): number => {
    const wrap = (v: number) => ((v % SIZE) + SIZE) % SIZE;
    const [a, b, f, g] = [Math.floor(x), Math.floor(y), x - Math.floor(x), y - Math.floor(y)];
    const at = (i: number, j: number) => broad[wrap(j) * SIZE + wrap(i)]!;
    return (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g;
  };
  const geometry = skin((u, v, out) => {
    const angle = Math.PI * 2 * (1 - u);
    const near = 330 + 90 * Math.sin(angle * 3 + 1) + 40 * Math.sin(angle * 7);
    const far = near + v * 620;
    const [x, z] = [Math.cos(angle) * far, -Math.sin(angle) * far];
    // The fjord opens to the sea in one direction.
    const opening = 1 - 0.8 * Math.exp(-(((angle - 1.95) / 0.22) ** 2));
    const rise = Math.min(1, v * 3.2) ** 0.8;
    out.set(x, -2 + rise * (14 + 165 * height(x * 0.11 + 40, z * 0.11) ** 1.7 * Math.min(1, 0.35 + v * 1.3)) * opening, z);
  }, 360, 22);
  const at = geometry.getAttribute('position');
  const facing = geometry.getAttribute('normal');
  const colours = new Float32Array(at.count * 3);
  const [forest, rock, snow, mixed] = [new Color('#2f4230'), new Color('#6a6b66'), new Color('#c9d2d6'), new Color()];
  for (let i = 0; i < at.count; i += 1) {
    const y = at.getY(i);
    const steep = 1 - facing.getY(i);
    mixed.copy(forest).lerp(rock, Math.min(1, Math.max(0, (y - 45) / 45 + steep * 0.8 - 0.25)));
    mixed.lerp(snow, Math.min(1, Math.max(0, (y - 78) / 22 - steep * 0.9)));
    mixed.toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  return geometry;
}

function townLights(): BufferGeometry {
  const { next } = createRng('town');
  const points: number[] = [];
  const colours: number[] = [];
  for (let i = 0; i < 260; i += 1) {
    const angle = Math.PI * (-0.2 + 1.4 * (i < 150 ? 0.52 + 0.16 * next() ** 2 : next()));
    const far = 330 + 90 * Math.sin(angle * 3 + 1) + 40 * Math.sin(angle * 7) + 6;
    points.push(Math.cos(angle) * far, 1 + next() ** 2 * 11, -Math.sin(angle) * far);
    const warm = next();
    colours.push(1, 0.62 + warm * 0.3, 0.3 + warm * 0.5);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3));
  return geometry;
}

/** The far shore. It ends the sea softly instead of with a line. */
export function Hills() {
  const look = useLook();
  const { ground, material, lights } = useMemo(() => {
    const made = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    made.onBeforeCompile = (shader) => {
      shader.uniforms.uNoise = { value: noiseTexture() };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform sampler2D uNoise;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float grain = texture2D(uNoise, vAt.xz * 0.011).r * 0.6 + texture2D(uNoise, vAt.xz * 0.037).r * 0.7;
          float trees = texture2D(uNoise, vAt.zx * 0.11).r;
          diffuseColor.rgb *= grain * 0.7 + trees * 0.65 - 0.05;
          // A strip of bare rock where the sea reaches.
          diffuseColor.rgb = mix(vec3(0.15, 0.145, 0.13) * (0.5 + trees), diffuseColor.rgb, smoothstep(1.0, 3.5, vAt.y + trees * 2.0));`);
    };
    const points = new Points(townLights(), new PointsMaterial({ size: 7, map: glowTexture(), vertexColors: true, transparent: true, opacity: look.lamps, depthWrite: false, blending: AdditiveBlending }));
    return { ground: land(), material: made, lights: points };
  }, [look]);
  useEffect(() => () => {
    ground.dispose();
    material.dispose();
    lights.geometry.dispose();
    (lights.material as PointsMaterial).dispose();
  }, [ground, material, lights]);
  return (
    <>
      <mesh geometry={ground} material={material} />
      {look.lamps > 0.5 && <primitive object={lights} />}
    </>
  );
}
