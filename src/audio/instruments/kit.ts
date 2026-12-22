import type { Random } from '@src/core/random';
import { bandpass, filter, highpass, lowpass } from '@src/audio/dsp/filters';
import { scatter, type Spray } from '@src/audio/dsp/grains';
import { add, fade, peak, saturate, scale } from '@src/audio/dsp/level';
import { whiteNoise } from '@src/audio/dsp/noise';
import { addPartial } from '@src/audio/dsp/partials';
import { complete } from '@src/audio/dsp/steps';
import type { Instrument } from './instrument';

const RATE = 48000;

// Three takes of each hit, so that no two in a row are the same.
function hit(seconds: number, play: (out: Float32Array, random: Random) => void): Instrument {
  return {
    notes: [0, 1, 2],
    dynamics: [0.7],
    rate: RATE,
    render(_note, _dynamic, random) {
      const out = new Float32Array(Math.round(seconds * RATE));
      play(out, random);
      fade(out, 0.0005 * RATE, 0.25 * out.length);
      return scale(out, 0.7 / peak(out));
    },
  };
}

function noiseBurst(length: number, attack: number, decay: number, random: Random): Float32Array {
  const data = whiteNoise(length, random);
  for (let i = 0; i < length; i++) {
    const t = i / RATE;
    data[i] *= (1 - Math.exp(-t / attack)) * Math.exp(-t / decay);
  }
  return data;
}

function beads(out: Float32Array, spray: Omit<Spray, 'glide'>, random: Random) {
  complete(scatter([out, out], out.length / RATE, { ...spray, glide: [0, 0] }, random, RATE));
}

// A felt beater on a small drum: a round thud with just enough skin to be heard on a laptop.
export const kick = hit(0.42, (out, random) => {
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += (2 * Math.PI * (54 + 95 * Math.exp(-t / 0.024))) / RATE;
    out[i] = Math.sin(phase) * Math.exp(-t / 0.08) * (1 - Math.exp(-t / 0.0015));
  }
  saturate(out, 2.2);
  add(out, filter(noiseBurst(1400, 0.0008, 0.008, random), bandpass(620, 0.6, RATE)), 0.5);
  filter(out, lowpass(2600, 0.7, RATE));
});

export const shaker = hit(0.16, (out, random) => {
  beads(
    out,
    {
      density: 16000,
      shape: (t) => Math.exp(-(((t - 0.026) / (t < 0.026 ? 0.012 : 0.034)) ** 2)),
      frequency: [4200, 11500],
      periods: [6, 18],
      spread: 0.6,
    },
    random,
  );
  filter(out, highpass(3200, 0.7, RATE));
});

export const rim = hit(0.14, (out, random) => {
  const tilt = 0.97 + 0.06 * random();
  for (const [frequency, gain, decay] of [
    [468, 0.6, 0.075],
    [1060, 1, 0.055],
    [1690, 0.6, 0.04],
    [2540, 0.35, 0.028],
    [3900, 0.2, 0.018],
  ]) {
    addPartial(out, { frequency: frequency * tilt, gain, decay }, RATE);
  }
  add(out, noiseBurst(200, 0.0002, 0.0012, random), 0.5);
  filter(out, lowpass(5200, 0.7, RATE));
});

export const brush = hit(0.3, (out, random) => {
  const wires = noiseBurst(out.length, 0.003, 0.052, random);
  add(out, filter(wires, bandpass(4200, 0.45, RATE)));
  addPartial(out, { frequency: 188 + 6 * random(), gain: 0.13, decay: 0.13 }, RATE);
  addPartial(out, { frequency: 322, gain: 0.05, decay: 0.09 }, RATE);
  filter(out, lowpass(8500, 0.6, RATE));
});

// A brush stirred in a circle on the drum head.
export const swirl = hit(0.62, (out, random) => {
  beads(
    out,
    {
      density: 9000,
      shape: (t) => Math.sin(Math.PI * Math.min(1, t / 0.6) ** 0.8) ** 1.6,
      frequency: [1700, 8000],
      periods: [5, 14],
      spread: 0.35,
    },
    random,
  );
});

export const conga = hit(0.42, (out, random) => {
  const tilt = 0.98 + 0.04 * random();
  addPartial(out, { frequency: 208 * tilt, gain: 1, decay: 0.34 }, RATE);
  addPartial(out, { frequency: 341 * tilt, gain: 0.3, decay: 0.16 }, RATE);
  addPartial(out, { frequency: 527 * tilt, gain: 0.18, decay: 0.09 }, RATE);
  addPartial(out, { frequency: 806 * tilt, gain: 0.1, decay: 0.05 }, RATE);
  const palm = noiseBurst(900, 0.0004, 0.004, random);
  add(out, filter(palm, bandpass(1400, 0.6, RATE)), 0.7);
});

// The tip of a stick on a dark cymbal.
export const ride = hit(1.1, (out, random) => {
  // Many faint partials, or the ear would hear a chord.
  for (let i = 0; i < 26; i++) {
    const frequency = 2100 * 4.6 ** ((i + random()) / 26);
    const gain = 0.03 + 0.05 * random();
    addPartial(out, { frequency, gain, decay: 1.5 - frequency / 9000, phase: 6 * random() }, RATE);
  }
  const wash = noiseBurst(out.length, 0.004, 0.22, random);
  add(out, filter(wash, highpass(4600, 0.7, RATE)), 0.4);
  add(out, filter(noiseBurst(400, 0.0003, 0.002, random), highpass(4000, 0.7, RATE)), 0.8);
});
