import type { Random } from '@src/core/random';
import { bandpass, filter, highpass } from '@src/audio/dsp/filters';
import { add } from '@src/audio/dsp/level';
import { whiteNoise } from '@src/audio/dsp/noise';
import { addPartial } from '@src/audio/dsp/partials';
import { type Effect, EFFECT_RATE } from './effect';

const RATE = EFFECT_RATE;

// Small solid sounds, the same in both ears.
function solid(takes: number, seconds: number, play: (out: Float32Array, random: Random) => void) {
  const effect: Effect = {
    takes,
    *render(random) {
      const out = new Float32Array(Math.round(seconds * RATE));
      play(out, random);
      yield;
      return [out, out.slice()];
    },
  };
  return effect;
}

// A few milliseconds of filtered noise: metal, cloth or water depending on the filter.
function click(length: number, frequency: number, q: number, random: Random): Float32Array {
  const data = whiteNoise(Math.round(length * RATE), random);
  for (let i = 0; i < data.length; i++) data[i] *= Math.exp((-6 * i) / data.length);
  return filter(data, bandpass(frequency, q, RATE));
}

// Curtain, mirror, and the little spring in between.
export const shutter = solid(2, 0.32, (out, random) => {
  const at = (seconds: number) => Math.round(seconds * RATE);
  add(out, click(0.012, 3400, 0.8, random), 1.6);
  add(out, click(0.03, 1500, 1.2, random), 0.9, at(0.004));
  add(out, click(0.05, 5200, 3, random), 0.35, at(0.03));
  add(out, click(0.014, 2600, 0.8, random), 1.3, at(0.092));
  add(out, click(0.04, 900, 1.1, random), 0.9, at(0.096));
  const body = new Float32Array(at(0.2));
  addPartial(body, { frequency: 2140, gain: 0.05, decay: 0.05 }, RATE);
  addPartial(body, { frequency: 310, gain: 0.1, decay: 0.05 }, RATE);
  add(out, body, 1, at(0.002));
  add(out, body, 0.8, at(0.094));
  filter(out, highpass(220, 0.7, RATE));
});

// A fingertip on a piece of driftwood. Tuned at play time.
export const tick = solid(3, 0.13, (out, random) => {
  const tilt = 0.985 + 0.03 * random();
  addPartial(out, { frequency: 880, gain: 1, decay: 0.06 }, RATE);
  addPartial(out, { frequency: 2390 * tilt, gain: 0.4, decay: 0.028 }, RATE);
  addPartial(out, { frequency: 4300 * tilt, gain: 0.15, decay: 0.014 }, RATE);
  add(out, click(0.003, 2600, 0.7, random), 0.5);
});

// The low shock under big moments, a falling D2. Tuned at play time.
export const thump = solid(1, 0.8, (out) => {
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const time = i / RATE;
    phase += (2 * Math.PI * 73.4 * (1 + 0.8 * Math.exp(-time / 0.022))) / RATE;
    const level = Math.exp(-time / 0.13) * (1 - Math.exp(-time / 0.003));
    // Pushed into saturation, it stays audible on small speakers.
    out[i] = Math.tanh(2.6 * Math.sin(phase) * level + 0.25 * level * level);
  }
  filter(out, highpass(30, 0.7, RATE));
});
