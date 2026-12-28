import { ACESFilmicToneMapping } from 'three';

/**
 * Everything that decides the light: low sun across the harbour, long shadows,
 * and the work lamps just switched on. Change it here, not in a game.
 */
export const look = {
  toneMapping: ACESFilmicToneMapping,
  exposure: 1,
  sky: {
    zenith: '#3d659c',
    horizon: '#f7c492',
    /** What the underside of things sees. */
    ground: '#35363a',
    cloudLight: '#ffcfa3',
    cloudDark: '#74809c',
    /** 0 is a clear sky, 1 is covered. */
    cover: 0.45,
  },
  /** Where the sun stands, seen from the middle of the scene. */
  sunDirection: [-9, 2.3, -3.4] as const,
  sun: { colour: '#ffbe80', strength: 5, disc: 30 },
  /** How much of the light comes from the whole sky. */
  skyLight: 1.05,
  haze: { colour: '#a7a5b6', density: 0.0014 },
  water: { deep: '#0d2a3a', ripple: 0.75 },
  /** 0 is dry ground, 1 has puddles. */
  wet: 0.35,
};

/** Paint for hulls and machines. */
export const paint = {
  hullRed: '#8a2a1c',
  hullBlue: '#143a56',
  hullGreen: '#1f5140',
  white: '#e4e3da',
  black: '#1c2226',
  safetyYellow: '#cf8d14',
  deck: '#4d5f58',
} as const;
