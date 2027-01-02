import { Color, Vector3 } from 'three';
import { AIRS, look } from './look';
import type { Air, Weather } from './look';

/**
 * The light and the weather as they are at this moment. There is one picture at a time, so there is one of this, and all the
 * materials share its uniforms: a change reaches every one of them without going through any.
 */

/** The same weather as colours and numbers that can be mixed. */
interface Mix {
  zenith: Color; horizon: Color; ground: Color; cloudLight: Color; cloudDark: Color; sun: Color; haze: Color; solid: Color; deep: Color;
  cover: number; strength: number; disc: number; skyLight: number; density: number; ripple: number; foam: number; swell: number; wet: number; lamps: number; rain: number; snow: number;
}
const mixOf = ({ sky, sun, skyLight, haze, water, wet, lamps, rain, snow }: Air): Mix => ({
  zenith: new Color(sky.zenith), horizon: new Color(sky.horizon), ground: new Color(sky.ground), cloudLight: new Color(sky.cloudLight), cloudDark: new Color(sky.cloudDark),
  sun: new Color(sun.colour), haze: new Color(haze.colour), solid: new Color(haze.solid ?? haze.colour), deep: new Color(water.deep),
  cover: sky.cover, strength: sun.strength, disc: sun.disc, skyLight, density: haze.density, ripple: water.ripple, foam: water.foam, swell: water.swell, wet, lamps, rain, snow,
});
const MIXES = Object.fromEntries(Object.entries(AIRS).map(([name, one]) => [name, mixOf(one)])) as Record<Weather, Mix>;
const COLOURS = ['zenith', 'horizon', 'ground', 'cloudLight', 'cloudDark', 'sun', 'haze', 'solid', 'deep'] as const;
const NUMBERS = ['cover', 'strength', 'disc', 'skyLight', 'density', 'ripple', 'foam', 'swell', 'wet', 'lamps', 'rain', 'snow'] as const;

const sunDirection = new Vector3(...look.sunDirection).normalize();
const uniformsOf = (mix: Mix) => ({
  uZenith: { value: mix.zenith }, uHorizon: { value: mix.horizon }, uGround: { value: mix.ground }, uCloudLight: { value: mix.cloudLight }, uCloudDark: { value: mix.cloudDark },
  uCover: { value: mix.cover }, uSunColour: { value: mix.sun }, uSunDirection: { value: sunDirection }, uDisc: { value: mix.disc },
  uHaze: { value: mix.haze }, uHazeDensity: { value: mix.density },
});
/** For the sky that the light comes from: what it will be, and not what it is now. The sun itself is left out. */
export const skyOf = (weather: Weather) => ({ ...uniformsOf(MIXES[weather]), uDisc: { value: 0 } });

const now = mixOf(AIRS.clear);
/** The glitter of the sun on water. */
const glint = new Color();
/** Smoke, which is lit by the sky. */
const smoke = new Color();
/** The light in the windows. */
const panes = new Color();

export const air = {
  now,
  /** Goes up with every change, for what cannot share a uniform: lights, and the fog of the scene. */
  version: 0,
  panes,
  uniforms: {
    ...uniformsOf(now),
    uDeep: { value: now.deep }, uRipple: { value: now.ripple }, uFoam: { value: now.foam },
    uWet: { value: now.wet }, uLamps: { value: now.lamps }, uGlint: { value: glint }, uSmoke: { value: smoke }, uRain: { value: now.rain }, uSnow: { value: now.snow },
  },
};

/** The weather between two others. `t` goes from 0 to 1. */
export function setAir(from: Weather, to: Weather, t: number): void {
  const [a, b] = [MIXES[from], MIXES[to]];
  for (const name of COLOURS) now[name].lerpColors(a[name], b[name], t);
  for (const name of NUMBERS) now[name] = a[name] + (b[name] - a[name]) * t;
  const { uniforms } = air;
  uniforms.uCover.value = now.cover;
  uniforms.uDisc.value = now.disc;
  uniforms.uHazeDensity.value = now.density;
  uniforms.uRipple.value = now.ripple;
  uniforms.uFoam.value = now.foam;
  uniforms.uWet.value = now.wet;
  uniforms.uLamps.value = now.lamps;
  uniforms.uRain.value = now.rain;
  uniforms.uSnow.value = now.snow;
  glint.copy(now.sun).multiplyScalar(now.disc * 0.12);
  smoke.copy(now.haze).lerp(now.cloudLight, 0.35);
  // A dark window is not quite black: it mirrors a little of the sky.
  panes.setScalar(0.035 + 0.965 * now.lamps);
  air.version += 1;
}
setAir('clear', 'clear', 1);

const bright = ({ zenith, horizon }: Mix): number => (['r', 'g', 'b'] as const).reduce((sum, part) => sum + zenith[part] + horizon[part], 0);
/** How strong the light from the sky of `to` is, so that it goes evenly from that of `from`. The light itself is made only once. */
export function skyLightAt(from: Weather, to: Weather, t: number): number {
  const [a, b] = [MIXES[from], MIXES[to]];
  const start = (a.skyLight * bright(a)) / bright(b);
  return start + (b.skyLight - start) * t;
}
