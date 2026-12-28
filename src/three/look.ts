import { AgXToneMapping } from 'three';

/** Light and colour of every 3D scene. Change it here, not in a game. */
export const look = {
  toneMapping: AgXToneMapping,
  exposure: 1.25,

  /** An overcast day at the coast, with the sun low behind thin cloud. */
  sky: { zenith: '#7f9fb0', horizon: '#dfe6e6', sea: '#3d535b' },
  /** Where the sun stands, seen from the middle of the scene. */
  sunDirection: [5, 7, 4] as const,
  sun: { colour: '#fff0d8', strength: 2.6 },
  /** How much of the light comes from the whole sky. */
  skyLight: 0.75,
};

/** Paint for hulls and machines. */
export const paint = {
  hullRed: '#8e2f22',
  hullBlue: '#1f4c66',
  hullGreen: '#2c5b48',
  white: '#dfe2dd',
  black: '#1c2226',
  safetyYellow: '#d79a1e',
} as const;
