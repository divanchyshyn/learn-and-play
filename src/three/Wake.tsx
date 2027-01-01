import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, ShaderMaterial } from 'three';
import { UNMIRRORED } from './layers';
import { look } from './look';
import { noiseTexture } from './textures';

/** Where the stern of something that sails is: its place, its heading in radians, and its speed from 0 to 1. */
export interface Trail {
  x: number;
  z: number;
  /** The height of the water. Left out it is the sea. */
  y?: number;
  heading: number;
  speed: number;
}

/** Places the foam remembers, and seconds between them. */
const PLACES = 56;
const EVERY = 0.16;
/** Seconds until the foam is gone. */
const LASTS = PLACES * EVERY;

const VERTEX = /* glsl */ `
attribute vec3 foam;
varying vec3 vFoam;
varying vec3 vWorld;
void main() {
  vFoam = foam;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uFoam;
uniform vec3 uHaze;
uniform float uHazeDensity;
varying vec3 vFoam;
varying vec3 vWorld;
void main() {
  float side = abs(vFoam.x);
  float age = vFoam.y;
  vec2 at = vWorld.xz;
  // Foam is a net with holes that grow as it gets older.
  float broad = texture2D(uNoise, at * 0.037).r;
  float net = texture2D(uNoise, at * 0.16 + broad * 0.1).g;
  float fine = texture2D(uNoise, at * 0.47).b * 0.6 + texture2D(uNoise, at * 0.9 + 0.4).r * 0.4;
  float lace = net * 0.62 + fine * 0.38;
  // Boiling water behind the propeller, and two waves that run out from the hull.
  float middle = (1.0 - smoothstep(0.02, 0.5, side)) * pow(1.0 - age, 1.6);
  float arms = smoothstep(0.62, 0.86, side) * (1.0 - smoothstep(0.86, 1.0, side)) * pow(1.0 - age, 1.3) * 0.72;
  float much = max(middle, arms) * vFoam.z;
  float seen = smoothstep(0.78 - much * 0.72, 1.12 - much * 0.62, lace + (broad - 0.5) * 0.25);
  // Water full of air is lighter than the rest, also where there is no foam.
  seen = max(seen * 0.8, middle * vFoam.z * 0.16);
  float far = length(cameraPosition - vWorld);
  float haze = 1.0 - exp(-uHazeDensity * uHazeDensity * far * far);
  gl_FragColor = vec4(mix(uFoam, uHaze, haze), seen);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** The foam behind something that sails. It lies where the hull has been, grows wider, and goes out. */
export function Wake({ follow, wide }: { follow: () => Trail; /** Half its width at the stern. */ wide: number }) {
  const { mesh, trail } = useMemo(() => {
    const geometry = new BufferGeometry();
    // Across: both edges and the middle, so that the foam bends without a crease.
    const across = 3;
    for (const name of ['position', 'foam']) geometry.setAttribute(name, new BufferAttribute(new Float32Array(PLACES * across * 3), 3).setUsage(DynamicDrawUsage));
    const index: number[] = [];
    for (let i = 0; i + 1 < PLACES; i += 1) for (let k = 0; k + 1 < across; k += 1) {
      const a = i * across + k;
      index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
    geometry.setIndex(index);
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: 2,
      uniforms: {
        uNoise: { value: noiseTexture() },
        uFoam: { value: new Color('#d9d4cb') },
        uHaze: { value: new Color(look.haze.colour) },
        uHazeDensity: { value: look.haze.density },
      },
    });
    const made = new Mesh(geometry, material);
    made.frustumCulled = false;
    // The mirror in the water does not need it.
    made.layers.set(UNMIRRORED);
    return { mesh: made, trail: { places: Array.from({ length: PLACES }, () => ({ x: 0, y: 0, z: 0, heading: 0, speed: 0, born: -LASTS })), latest: 0, clock: 0, begun: false } };
  }, []);
  useEffect(() => () => {
    mesh.geometry.dispose();
    (mesh.material as ShaderMaterial).dispose();
  }, [mesh]);

  useFrame((_, delta) => {
    trail.clock += Math.min(delta, 0.1);
    const { places, clock } = trail;
    if (clock - places[trail.latest]!.born >= EVERY) trail.latest = (trail.latest + 1) % PLACES;
    const now = follow();
    if (!trail.begun) {
      trail.begun = true;
      for (const place of places) Object.assign(place, now, { y: now.y ?? 0, speed: 0 });
    }
    // The newest is always at the stern.
    const fresh = places[trail.latest]!;
    const isNew = clock - fresh.born >= EVERY;
    fresh.x = now.x;
    fresh.z = now.z;
    fresh.y = now.y ?? 0;
    fresh.heading = now.heading;
    fresh.speed = Math.min(1, Math.abs(now.speed));
    if (isNew) fresh.born = clock;

    const at = mesh.geometry.getAttribute('position') as BufferAttribute;
    const foam = mesh.geometry.getAttribute('foam') as BufferAttribute;
    for (let i = 0; i < PLACES; i += 1) {
      const one = places[(trail.latest - i + PLACES) % PLACES]!;
      const age = Math.min(1, (clock - one.born) / LASTS);
      const half = wide * (1.15 + 3.4 * age * one.speed + 0.8 * age);
      for (let k = 0; k < 3; k += 1) {
        const side = k - 1;
        at.setXYZ(i * 3 + k, one.x + Math.cos(one.heading) * half * side, one.y + 0.05, one.z - Math.sin(one.heading) * half * side);
        foam.setXYZ(i * 3 + k, side, age, one.speed);
      }
    }
    at.needsUpdate = true;
    foam.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}
