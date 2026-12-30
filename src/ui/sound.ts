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

export interface Hum {
  /** How hard it works, from 0 to 1. */
  set: (power: number) => void;
  stop: () => void;
}

/** An engine that runs until it is stopped. `note` is its pitch when it idles. It follows the switch for sound. */
export function hum(note: number): Hum {
  let parts: { engines: OscillatorNode[]; filter: BiquadFilterNode; gain: GainNode; ctx: AudioContext } | null = null;
  let now = 0;
  const start = (ctx: AudioContext) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 160;
    filter.connect(gain).connect(ctx.destination);
    // Two that are not quite the same, so that it throbs.
    const engines = [1, 1.013].map((off) => {
      const engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = note * off;
      engine.connect(filter);
      engine.start();
      return engine;
    });
    return { engines, filter, gain, ctx };
  };
  const apply = () => {
    const ctx = listen();
    if (!ctx) {
      parts?.gain.gain.setTargetAtTime(0, parts.ctx.currentTime, 0.05);
      return;
    }
    parts ??= start(ctx);
    const { engines, filter, gain } = parts;
    engines.forEach((engine, i) => engine.frequency.setTargetAtTime(note * (1 + now * 0.9) * (i ? 1.013 : 1), ctx.currentTime, 0.35));
    filter.frequency.setTargetAtTime(150 + now * 260, ctx.currentTime, 0.3);
    gain.gain.setTargetAtTime(0.035 + now * 0.075, ctx.currentTime, 0.25);
  };
  const unfollow = progress.store.subscribe((state, before) => {
    if (state.sound !== before.sound) apply();
  });
  return {
    set: (power) => {
      now = Math.min(1, Math.abs(power));
      apply();
    },
    stop: () => {
      unfollow();
      if (!parts) return;
      const { engines, gain, ctx } = parts;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      engines.forEach((engine) => engine.stop(ctx.currentTime + 0.8));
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
