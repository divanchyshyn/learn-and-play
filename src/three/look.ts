import { ACESFilmicToneMapping } from 'three';

/** Everything that decides the light of a scene. Change it here, not in a game. */
export interface Look {
  exposure: number;
  sky: {
    zenith: string;
    horizon: string;
    /** What the underside of things sees. */
    ground: string;
    cloudLight: string;
    cloudDark: string;
    /** 0 is a clear sky, 1 is covered. */
    cover: number;
  };
  /** Where the sun stands, seen from the middle of the scene. */
  sunDirection: readonly [number, number, number];
  sun: { colour: string; strength: number; disc: number; blur: number };
  /** How much of the light comes from the whole sky. */
  skyLight: number;
  haze: { colour: string; density: number };
  water: { deep: string; ripple: number };
  /** 0 is dry ground, 1 has puddles. */
  wet: number;
  /** How bright work lamps and windows are. 0 is off. */
  lamps: number;
}

export const toneMapping = ACESFilmicToneMapping;

/** Overcast, just after rain: soft light, wet concrete, cool colours. */
export const morning: Look = {
  exposure: 1.12,
  sky: { zenith: '#7d97a8', horizon: '#d3dcde', ground: '#4c5150', cloudLight: '#e9edec', cloudDark: '#77868f', cover: 0.8 },
  sunDirection: [-6, 9, 5],
  sun: { colour: '#fff3df', strength: 2.4, disc: 0, blur: 6 },
  skyLight: 1,
  haze: { colour: '#c3ced1', density: 0.0021 },
  water: { deep: '#14323a', ripple: 1 },
  wet: 1,
  lamps: 0.25,
};

/** Low sun across the harbour, long shadows, and the work lamps just switched on. */
export const evening: Look = {
  exposure: 1,
  sky: { zenith: '#3d659c', horizon: '#f7c492', ground: '#35363a', cloudLight: '#ffcfa3', cloudDark: '#74809c', cover: 0.45 },
  sunDirection: [-9, 2.3, -3.4],
  sun: { colour: '#ffbe80', strength: 5, disc: 30, blur: 2 },
  skyLight: 1.05,
  haze: { colour: '#a7a5b6', density: 0.0014 },
  water: { deep: '#0d2a3a', ripple: 0.75 },
  wet: 0.35,
  lamps: 1,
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
