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

/** What the weather changes. Everything that is not here is as on a clear evening. */
export interface Air {
  sky: { zenith: string; horizon: string; ground: string; cloudLight: string; cloudDark: string; cover: number };
  sun: { colour: string; strength: number; disc: number };
  skyLight: number;
  /**
   * `solid` is the colour of what the haze hides wholly, as it comes out on the screen. three puts its fog on after the tones, and the sea and
   * the sky mix theirs before, so in thick fog the mountains would stand out as a shade of their own. Left out: as `colour`.
   */
  haze: { colour: string; density: number; solid?: string };
  /** `foam` is white on the tops of the waves, and `swell` how much more than usual everything that floats rocks. */
  water: { deep: string; ripple: number; foam: number; swell: number };
  wet: number;
  /** How much of the light in lamps and windows is on. */
  lamps: number;
  /** How much falls, from 0 to 1. */
  rain: number;
  snow: number;
}

const clear: Air = { ...look, water: { ...look.water, foam: 0, swell: 1 }, lamps: 1, rain: 0, snow: 0 };

/** The weather. `dark` is a power cut, late in the evening. The sun always stands in the same place, so the shadows do too. */
export const AIRS = {
  clear,
  storm: {
    sky: { zenith: '#2c3742', horizon: '#76828a', ground: '#23272a', cloudLight: '#8b969c', cloudDark: '#27313a', cover: 0.8 },
    sun: { colour: '#c9cdd0', strength: 0.55, disc: 0 }, skyLight: 1, haze: { colour: '#66727a', density: 0.0042 },
    water: { deep: '#12272d', ripple: 2.1, foam: 1, swell: 4 }, wet: 0.72, lamps: 1, rain: 1, snow: 0,
  },
  fog: {
    sky: { zenith: '#aeb4b6', horizon: '#b9bbb8', ground: '#4b4f50', cloudLight: '#bfc2c0', cloudDark: '#a4abad', cover: 0.3 },
    sun: { colour: '#ffe9cf', strength: 0.9, disc: 0.6 }, skyLight: 0.95, haze: { colour: '#b1b4b2', density: 0.0125, solid: '#bec0be' },
    water: { deep: '#2a3e44', ripple: 0.4, foam: 0, swell: 0.6 }, wet: 0.5, lamps: 1, rain: 0, snow: 0,
  },
  snow: {
    sky: { zenith: '#7b8896', horizon: '#c3c6ca', ground: '#5a5f65', cloudLight: '#d3d4d6', cloudDark: '#8d97a1', cover: 0.72 },
    sun: { colour: '#f3e3d6', strength: 0.9, disc: 0 }, skyLight: 1, haze: { colour: '#aeb5bc', density: 0.0052 },
    water: { deep: '#1a323d', ripple: 0.6, foam: 0, swell: 1 }, wet: 0.3, lamps: 1, rain: 0, snow: 1,
  },
  dark: {
    sky: { zenith: '#1b2b4a', horizon: '#6f6c82', ground: '#14171c', cloudLight: '#8a7480', cloudDark: '#1d2638', cover: 0.4 },
    sun: { colour: '#b9a6c4', strength: 1.1, disc: 0 }, skyLight: 2.1, haze: { colour: '#4a526c', density: 0.0022 },
    water: { deep: '#0a1a26', ripple: 0.6, foam: 0, swell: 1 }, wet: 0.35, lamps: 0, rain: 0, snow: 0,
  },
} as const satisfies Record<string, Air>;
export type Weather = keyof typeof AIRS;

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
