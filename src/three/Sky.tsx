import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BackSide, Color, FogExp2, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { DirectionalLight } from 'three';
import { look } from './look';
import { SKY_LAST } from './layers';
import type { Point } from './shapes';
import { noiseTexture } from './textures';

const VERTEX = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  vec4 at = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  // As far away as anything can be, so that it is always behind.
  gl_Position = at.xyww;
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uCloudLight;
uniform vec3 uCloudDark;
uniform float uCover;
uniform vec3 uSunColour;
uniform vec3 uSunDirection;
uniform float uDisc;
varying vec3 vDirection;
void main() {
  vec3 d = normalize(vDirection);
  float up = max(d.y, 0.0);
  float sun = max(dot(d, uSunDirection), 0.0);
  // The warm band at the horizon is strongest on the side of the sun.
  float side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSunDirection.xz));
  vec3 horizon = mix(mix(uHorizon, uZenith, 0.42), uHorizon, side);
  vec3 colour = mix(horizon, uZenith, 1.0 - exp(-3.2 * up));
  colour += uSunColour * (0.12 * pow(sun, 5.0) + 0.35 * pow(sun, 40.0)) * (1.0 - uCover * 0.6);

  // Clouds on a flat ceiling, stretched towards the horizon as real ones are.
  vec2 ceiling = d.xz / (up + 0.11);
  float shape = texture2D(uNoise, ceiling * vec2(0.045, 0.075)).a * 0.62 + texture2D(uNoise, ceiling * vec2(0.13, 0.21) + 0.3).r * 0.38;
  float lit = texture2D(uNoise, ceiling * vec2(0.045, 0.075) - uSunDirection.xz * 0.012 + 0.004).a * 0.62 + texture2D(uNoise, ceiling * vec2(0.13, 0.21) + 0.3 - uSunDirection.xz * 0.02).r * 0.38;
  float edge = 1.0 - uCover;
  float body = smoothstep(edge - 0.08, edge + 0.32, shape) * smoothstep(0.0, 0.09, up);
  float light = clamp(0.5 + (shape - lit) * 3.5 + pow(sun, 3.0) * 0.5 - (shape - edge) * 0.55, 0.0, 1.0);
  colour = mix(colour, mix(uCloudDark, uCloudLight, light), body * 0.92);

  colour += uSunColour * uDisc * smoothstep(0.99955, 0.9998, sun) * (1.0 - body);
  colour = mix(colour, uGround, smoothstep(0.0, -0.05, d.y));
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function createSky(disc: number): Mesh<SphereGeometry, ShaderMaterial> {
  const { sky, sun, sunDirection } = look;
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: BackSide,
    depthWrite: false,
    uniforms: {
      uNoise: { value: noiseTexture() },
      uZenith: { value: new Color(sky.zenith) },
      uHorizon: { value: new Color(sky.horizon) },
      uGround: { value: new Color(sky.ground) },
      uCloudLight: { value: new Color(sky.cloudLight) },
      uCloudDark: { value: new Color(sky.cloudDark) },
      uCover: { value: sky.cover },
      uSunColour: { value: new Color(sun.colour) },
      uSunDirection: { value: new Vector3(...sunDirection).normalize() },
      uDisc: { value: disc },
    },
  });
  const mesh = new Mesh(new SphereGeometry(10, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = SKY_LAST;
  return mesh;
}

function free(sky: Mesh<SphereGeometry, ShaderMaterial>): void {
  sky.geometry.dispose();
  sky.material.dispose();
}

/** The sky with its clouds and haze, and the light and reflections that come from it. */
export function Sky() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const sky = useMemo(() => createSky(look.sun.disc), []);
  useEffect(() => () => free(sky), [sky]);

  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const surroundings = new Scene();
    const copy = createSky(0);
    surroundings.add(copy);
    const light = generator.fromScene(surroundings, 0.01);
    generator.dispose();
    free(copy);
    scene.environment = light.texture;
    scene.environmentIntensity = look.skyLight;
    scene.fog = new FogExp2(look.haze.colour, look.haze.density);
    invalidate();
    return () => {
      scene.environment = null;
      scene.fog = null;
      light.dispose();
    };
  }, [gl, scene, invalidate]);

  return <primitive object={sky} />;
}

/** The shadows are moved this many metres at a time, so that their edges do not crawl. */
const LEAP = 8;

/**
 * The sun, with shadows over an area of this many metres around the middle, or
 * around what it follows.
 */
export function Sun({ reach = 12, follow }: { reach?: number; follow?: () => Point }) {
  const { sunDirection: [x, y, z], sun } = look;
  const away = (reach * 2.5) / Math.hypot(x, y, z);
  const light = useRef<DirectionalLight>(null);
  useFrame(() => {
    if (!follow || !light.current) return;
    const [atX, atY, atZ] = follow().map((v) => Math.round(v / LEAP) * LEAP) as [number, number, number];
    const { position, target } = light.current;
    if (target.position.x === atX && target.position.y === atY && target.position.z === atZ) return;
    target.position.set(atX, atY, atZ);
    // It is not in the scene, so nobody else does this.
    target.updateMatrixWorld();
    position.set(atX + x * away, atY + y * away, atZ + z * away);
  });
  return (
    <directionalLight
      ref={light}
      position={[x * away, y * away, z * away]}
      color={sun.colour}
      intensity={sun.strength}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-radius={2}
      shadow-bias={-0.0005}
      shadow-normalBias={0.05}
    >
      <orthographicCamera key={reach} attach="shadow-camera" args={[-reach, reach, reach, -reach, 0.1, reach * 5]} />
    </directionalLight>
  );
}
