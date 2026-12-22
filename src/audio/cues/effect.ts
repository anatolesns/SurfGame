import type { Random } from '@src/core/random';
import type { Steps } from '@src/audio/dsp/steps';

// A short sound rendered once, in a few takes so that it never repeats exactly.
export interface Effect {
  takes: number;
  // Two channels at EFFECT_RATE.
  render(random: Random): Steps<Float32Array[]>;
}

export const EFFECT_RATE = 48000;
