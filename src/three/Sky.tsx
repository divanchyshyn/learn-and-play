import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BackSide, Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { look } from './look';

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
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSea;
uniform vec3 uSunColour;
uniform vec3 uSunDirection;
varying vec3 vDirection;
void main() {
  vec3 d = normalize(vDirection);
  vec3 colour = mix(uHorizon, uZenith, pow(max(d.y, 0.0), 0.55));
  colour = mix(colour, uSea, smoothstep(0.0, -0.012, d.y));
  float sun = max(dot(d, uSunDirection), 0.0);
  colour += uSunColour * (0.25 * pow(sun, 6.0) + 2.0 * pow(sun, 90.0)) * step(0.0, d.y);
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function createSky(): Mesh<SphereGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new Color(look.sky.zenith) },
      uHorizon: { value: new Color(look.sky.horizon) },
      uSea: { value: new Color(look.sky.sea) },
      uSunColour: { value: new Color(look.sun.colour) },
      uSunDirection: { value: new Vector3(...look.sunDirection).normalize() },
    },
  });
  const sky = new Mesh(new SphereGeometry(10, 32, 16), material);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}

/** The sky, and the light and reflections that come from it. Made in code: nothing is downloaded. */
export function Sky() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const sky = useMemo(() => createSky(), []);

  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const surroundings = new Scene();
    const copy = createSky();
    surroundings.add(copy);
    const light = generator.fromScene(surroundings, 0.02);
    generator.dispose();
    copy.geometry.dispose();
    copy.material.dispose();
    scene.environment = light.texture;
    scene.environmentIntensity = look.skyLight;
    invalidate();
    return () => {
      scene.environment = null;
      light.dispose();
    };
  }, [gl, scene, invalidate]);

  return <primitive object={sky} />;
}

/** The sun, with shadows over an area of this many metres around the middle. */
export function Sun({ reach = 12 }: { reach?: number }) {
  const [x, y, z] = look.sunDirection;
  const away = (reach * 2) / Math.hypot(x, y, z);
  return (
    <directionalLight
      position={[x * away, y * away, z * away]}
      color={look.sun.colour}
      intensity={look.sun.strength}
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
    >
      <orthographicCamera key={reach} attach="shadow-camera" args={[-reach, reach, reach, -reach, 0.1, reach * 4]} />
    </directionalLight>
  );
}
