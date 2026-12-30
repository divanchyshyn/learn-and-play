import { createRng } from '../maths';
import { progress } from '../progress';

/** Every sound is made here in code, and all are silent when the player has turned sound off. */

let context: AudioContext | null = null;
let hiss: AudioBuffer | null = null;

function listen(): AudioContext | null {
  if (!progress.store.getState().sound || typeof AudioContext === 'undefined') return null;
  context ??= new AudioContext();
  // Browsers keep sound off until the first press.
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
  return context;
}

/** Rises quickly and dies away, so that nothing clicks. */
function envelope(ctx: AudioContext, start: number, duration: number, volume: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.01, duration / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  gain.connect(ctx.destination);
  return gain;
}

export interface Tone {
  frequency: number;
  /** Slides to this frequency. */
  to?: number;
  /** Seconds before it starts, and how long it lasts. */
  delay?: number;
  duration?: number;
  shape?: OscillatorType;
  volume?: number;
}

/** One note, such as a motor, a bell or a beam that rings. */
export function tone({ frequency, to, delay = 0, duration = 0.15, shape = 'sine', volume = 0.12 }: Tone): void {
  const ctx = listen();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  oscillator.type = shape;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (to) oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  oscillator.connect(envelope(ctx, start, duration, volume));
  oscillator.start(start);
  oscillator.stop(start + duration);
}

/** A burst of noise around a pitch, such as a knock, a splash or steam. */
export function noise({ frequency, delay = 0, duration = 0.1, volume = 0.2, sharpness = 1 }: Omit<Tone, 'to' | 'shape'> & { sharpness?: number }): void {
  const ctx = listen();
  if (!ctx) return;
  if (!hiss) {
    const { next } = createRng('hiss');
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    hiss.getChannelData(0).forEach((_, i, data) => {
      data[i] = next() * 2 - 1;
    });
  }
  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = sharpness;
  source.connect(filter).connect(envelope(ctx, start, duration, volume));
  source.start(start);
  source.stop(start + duration);
}

export interface Engine {
  /** How hard it works, from 0 to 1. Null when it stands still. */
  set: (power: number | null) => void;
  stop: () => void;
}

export type EngineKind = 'diesel' | 'rotors' | 'radial' | 'electric' | 'rocket';

/** Firings in one round of the engine, before it repeats itself. */
const CYLINDERS = 6;
/** Firings in a second when it idles. */
const IDLE = 9;
/** Seconds one of them rings in the hull. */
const RINGS = 0.12;

/**
 * One round of a slow ship's diesel. Every firing is a knock, not a note: a thud in the exhaust, a ring in the hull and
 * a clatter from the valves, over the rumble of the whole machine. Most of it is above 150 Hz, or a phone would not be
 * heard at all. No two cylinders are quite alike, which is what makes it sound like a machine.
 */
export function dieselRound(rate: number): Float32Array<ArrayBuffer> {
  const { next } = createRng('diesel');
  const gap = rate / IDLE;
  const data = new Float32Array(Math.round(gap * CYLINDERS));
  // The rumble never stops, so that there is no silence between the knocks. The second time around, it has no seam.
  const grit = Array.from(data, () => next() * 2 - 1);
  let rumble = 0;
  for (let i = 0; i < data.length * 2; i += 1) {
    rumble += (grit[i % data.length]! - rumble) * 0.06;
    data[i % data.length] = rumble * 0.5;
  }
  for (let cylinder = 0; cylinder < CYLINDERS; cylinder += 1) {
    const start = Math.round((cylinder + (next() - 0.5) * 0.09) * gap);
    const strong = 0.72 + next() * 0.28;
    const [thud, ring, shell] = [66 + next() * 7, 158 + next() * 24, 330 + next() * 60];
    let soot = 0;
    let knock = 0;
    for (let i = 0; i < rate * RINGS; i += 1) {
      const t = i / rate;
      const hiss = next() * 2 - 1;
      // Noise with the sharp part taken off, as it is after the silencer.
      soot += (hiss - soot) * 0.11;
      knock += (hiss - knock) * 0.24;
      const rise = Math.min(1, t / 0.004);
      const end = 1 - t / RINGS;
      const sound = Math.sin(t * thud * 2 * Math.PI) * Math.exp(-t * 32) * 0.42
        + Math.sin(t * ring * 2 * Math.PI) * Math.exp(-t * 36) * 0.4
        + Math.sin(t * shell * 2 * Math.PI) * Math.exp(-t * 62) * 0.3
        + soot * Math.exp(-t * 26) * 1.7
        + (knock - soot) * Math.exp(-t * 85) * 1.1;
      const at = (start + i + data.length) % data.length;
      data[at] = data[at]! + sound * rise * end * strong;
    }
  }
  return data;
}

/**
 * Rotors in the air, two seconds of it: a soft rush that comes and goes with the blades. Six of them never turn quite
 * alike, so their beats slide in and out of each other and there is no steady tone.
 */
export function rotorRound(rate: number): Float32Array<ArrayBuffer> {
  const { next } = createRng('rotors');
  const data = new Float32Array(rate * 2);
  const grit = Array.from(data, () => next() * 2 - 1);
  // Whole turns in the round, so that it has no seam.
  const beats = [37, 39, 42, 44, 47, 50].map((times) => ({ times, at: next() * 6 }));
  let [low, soft] = [0, 0];
  for (let i = 0; i < data.length * 2; i += 1) {
    const at = i % data.length;
    const t = (at / data.length) * Math.PI * 2;
    soft += (grit[at]! - soft) * 0.13;
    low += (soft - low) * 0.022;
    const chop = beats.reduce((sum, beat) => sum + Math.max(0, Math.sin(t * beat.times + beat.at)) ** 3, 0) / beats.length;
    data[at] = (soft - low) * (0.35 + 1.9 * chop);
  }
  return data;
}

/** Cylinders of a radial engine, and firings a second when it idles. */
const RADIAL = { cylinders: 9, idle: 21 } as const;
/**
 * Two turns of an old radial engine. Short, dry barks from an open exhaust, each cylinder with its own strength and a
 * little out of time, over the rush of the propeller.
 */
export function radialRound(rate: number): Float32Array<ArrayBuffer> {
  const { next } = createRng('radial');
  const { cylinders, idle } = RADIAL;
  const gap = rate / idle;
  const data = new Float32Array(Math.round(gap * cylinders * 2));
  const grit = Array.from(data, () => next() * 2 - 1);
  let air = 0;
  for (let i = 0; i < data.length * 2; i += 1) {
    air += (grit[i % data.length]! - air) * 0.09;
    data[i % data.length] = air * 0.55;
  }
  const strengths = Array.from({ length: cylinders }, () => 0.55 + next() * 0.45);
  for (let shot = 0; shot < cylinders * 2; shot += 1) {
    const start = Math.round((shot + (next() - 0.5) * 0.16) * gap);
    const [low, mid] = [104 + next() * 16, 215 + next() * 50];
    let smoke = 0;
    for (let i = 0; i < rate * 0.07; i += 1) {
      const t = i / rate;
      smoke += (next() * 2 - 1 - smoke) * 0.16;
      const sound = Math.sin(t * low * 2 * Math.PI) * Math.exp(-t * 48) * 0.5 + Math.sin(t * mid * 2 * Math.PI) * Math.exp(-t * 70) * 0.35 + smoke * Math.exp(-t * 42) * 1.5;
      const at = (start + i + data.length) % data.length;
      data[at] = data[at]! + sound * Math.min(1, t / 0.003) * (1 - t / 0.07) * strengths[shot % cylinders]!;
    }
  }
  return data;
}

/**
 * An electric motor heard through the hull: water that rushes past and gurgles, with a soft beat from the propeller.
 * Eight seconds long, so that nobody hears it come round.
 */
export function electricRound(rate: number): Float32Array<ArrayBuffer> {
  const { next } = createRng('electric');
  const data = new Float32Array(rate * 8);
  const grit = Array.from(data, () => next() * 2 - 1);
  const swells = [3, 5, 8, 13].map((times) => ({ times, at: next() * 6 }));
  let [low, soft] = [0, 0];
  for (let i = 0; i < data.length * 2; i += 1) {
    const at = i % data.length;
    const t = (at / data.length) * Math.PI * 2;
    soft += (grit[at]! - soft) * 0.07;
    low += (soft - low) * 0.011;
    const swell = swells.reduce((sum, one) => sum + Math.sin(t * one.times + one.at), 0) / swells.length;
    const beat = Math.max(0, Math.sin(t * 27 + Math.sin(t * 2))) ** 2;
    data[at] = (soft - low) * (1.3 + 0.7 * swell + 0.8 * beat);
  }
  // Bubbles, each a short tone that rises.
  for (let bubble = 0; bubble < 26; bubble += 1) {
    const start = Math.floor(next() * data.length);
    const [tone, long, loud] = [260 + next() * 420, 0.04 + next() * 0.06, 0.05 + next() * 0.07];
    for (let i = 0; i < rate * long; i += 1) {
      const t = i / rate;
      const at = (start + i) % data.length;
      data[at] = data[at]! + Math.sin(2 * Math.PI * tone * t * (1 + (t / long) * 0.7)) * Math.sin((t / long) * Math.PI) ** 2 * loud;
    }
  }
  return data;
}

/** A rocket heard from a good way off: a deep, torn rumble that rolls, with crackles in it. Seven seconds long. */
export function rocketRound(rate: number): Float32Array<ArrayBuffer> {
  const { next } = createRng('rocket');
  const data = new Float32Array(rate * 7);
  const grit = Array.from(data, () => next() * 2 - 1);
  const rolls = [4, 7, 11, 19, 31].map((times) => ({ times, at: next() * 6 }));
  let [soft, low, deep] = [0, 0, 0];
  for (let i = 0; i < data.length * 2; i += 1) {
    const at = i % data.length;
    const t = (at / data.length) * Math.PI * 2;
    soft += (grit[at]! - soft) * 0.05;
    low += (soft - low) * 0.02;
    deep += (low - deep) * 0.002;
    const roll = rolls.reduce((sum, one) => sum + Math.sin(t * one.times + one.at), 0) / rolls.length;
    data[at] = (low - deep) * (3.4 + 2 * roll) + (soft - low) * (0.35 + 0.25 * roll);
  }
  for (let crackle = 0; crackle < 90; crackle += 1) {
    const start = Math.floor(next() * data.length);
    const loud = 0.05 + next() * 0.13;
    let torn = 0;
    for (let i = 0; i < rate * 0.05; i += 1) {
      const at = (start + i) % data.length;
      torn += (next() * 2 - 1 - torn) * 0.2;
      data[at] = data[at]! + torn * loud * Math.min(1, i / (rate * 0.002)) * Math.exp((-i / rate) * 70);
    }
  }
  return data;
}

interface Voice {
  round: (rate: number) => Float32Array<ArrayBuffer>;
  /** At rest and at full power: how fast the round is played, up to which tone it is heard, and how loud it is. */
  pace: readonly [number, number];
  tone: readonly [number, number];
  volume: readonly [number, number];
}
const VOICES: Readonly<Record<EngineKind, Voice>> = {
  diesel: { round: dieselRound, pace: [1, 1.75], tone: [700, 1300], volume: [0.13, 0.2] },
  radial: { round: radialRound, pace: [0.8, 1.9], tone: [800, 1500], volume: [0.13, 0.2] },
  electric: { round: electricRound, pace: [0.75, 1.15], tone: [420, 900], volume: [0.2, 0.34] },
  rocket: { round: rocketRound, pace: [0.85, 1.15], tone: [320, 1500], volume: [0.02, 0.42] },
  rotors: { round: rotorRound, pace: [0.92, 1.2], tone: [900, 1700], volume: [0.2, 0.32] },
};

/** An engine that runs until it is stopped. It follows the switch for sound. */
export function engineOf(kind: EngineKind): Engine {
  const { round: makeRound, pace, tone: tones, volume } = VOICES[kind];
  const between = ([from, to]: readonly [number, number], power: number): number => from + (to - from) * power;
  let parts: { round: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode; ctx: AudioContext } | null = null;
  let now: number | null = null;
  const start = (ctx: AudioContext) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = tones[0];
    filter.Q.value = 0.3;
    filter.connect(gain).connect(ctx.destination);
    const made = makeRound(ctx.sampleRate);
    const buffer = ctx.createBuffer(1, made.length, ctx.sampleRate);
    buffer.copyToChannel(made, 0);
    const round = ctx.createBufferSource();
    round.buffer = buffer;
    round.loop = true;
    round.connect(filter);
    round.start();
    return { round, filter, gain, ctx };
  };
  const apply = () => {
    const ctx = now === null ? null : listen();
    if (!ctx || now === null) {
      parts?.gain.gain.setTargetAtTime(0, parts.ctx.currentTime, 0.15);
      return;
    }
    parts ??= start(ctx);
    const { round, filter, gain } = parts;
    // A heavy engine takes its time.
    round.playbackRate.setTargetAtTime(between(pace, now), ctx.currentTime, 0.5);
    filter.frequency.setTargetAtTime(between(tones, now), ctx.currentTime, 0.4);
    gain.gain.setTargetAtTime(between(volume, now), ctx.currentTime, 0.3);
  };
  const unfollow = progress.store.subscribe((state, before) => {
    if (state.sound !== before.sound) apply();
  });
  return {
    set: (power) => {
      now = power === null ? null : Math.min(1, Math.abs(power));
      apply();
    },
    stop: () => {
      unfollow();
      if (!parts) return;
      const { round, gain, ctx } = parts;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      round.stop(ctx.currentTime + 0.8);
      parts = null;
    },
  };
}

/** What every game has in common. A game adds its own with `tone` and `noise`. */
const SOUNDS = {
  /** Something was placed or a switch was set. */
  click: () => noise({ frequency: 2200, duration: 0.04, volume: 0.25 }),
  /** Metal on metal: a part was mounted. */
  clank: () => {
    noise({ frequency: 900, duration: 0.08, volume: 0.5 });
    tone({ frequency: 523, duration: 0.35, volume: 0.05, shape: 'triangle' });
    tone({ frequency: 1318, duration: 0.25, volume: 0.03 });
  },
  /** A task is solved: a ship's bell, struck twice. */
  solved: () => {
    for (const delay of [0, 0.22]) {
      tone({ frequency: 880, delay, duration: 0.9, volume: 0.09 });
      tone({ frequency: 2350, delay, duration: 0.4, volume: 0.03 });
    }
  },
  /** An answer missed: a dull, neutral thud. Never a scolding sound. */
  missed: () => {
    tone({ frequency: 150, to: 90, duration: 0.18, volume: 0.2 });
    noise({ frequency: 240, duration: 0.09, volume: 0.3 });
  },
  /** Kroner in the box. */
  coins: () => {
    for (const [i, frequency] of [2637, 3136, 2793].entries()) tone({ frequency, delay: i * 0.07, duration: 0.18, volume: 0.04 });
  },
};

export type SoundName = keyof typeof SOUNDS;

export function play(name: SoundName): void {
  SOUNDS[name]();
}
