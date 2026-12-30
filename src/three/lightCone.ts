import { AdditiveBlending, ConeGeometry, ShaderMaterial } from 'three';

/** Light in the air: strongest at the lamp, and thinner towards the sides of the cone, so that it has no edge. */
const VERTEX = /* glsl */ `
varying float vDown;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vDown = 0.5 - position.y;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalMatrix * normal;
  vView = -at.xyz;
  gl_Position = projectionMatrix * at;
}
`;
const FRAGMENT = /* glsl */ `
uniform float uMuch;
varying float vDown;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float through = pow(abs(dot(normalize(vNormal), normalize(vView))), 2.5);
  gl_FragColor = vec4(vec3(1.0, 0.88, 0.68) * through * pow(1.0 - vDown, 1.8) * uMuch, 1.0);
}
`;

/** A cone of light with its tip at y = 0, one metre down and one metre wide at each side. `shine` sets how strong it is. */
export function lightCone(): { shape: ConeGeometry; light: ShaderMaterial; shine: (much: number) => void } {
  const much = { value: 0 };
  return {
    shape: new ConeGeometry(1, 1, 32, 1, true).translate(0, -0.5, 0),
    light: new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uMuch: much }, transparent: true, blending: AdditiveBlending, depthWrite: false }),
    shine: (now) => {
      much.value = now;
    },
  };
}
