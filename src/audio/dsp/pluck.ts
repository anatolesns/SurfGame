import { type Random } from '@src/core/random';
import { filter, lowpass } from './filters';

export interface StringTone {
  // Seconds to lose 60 dB, for the fundamental and around 2.5 kHz.
  sustain: number;
  treble: number;
  // Plucking point, as a fraction of the string.
  position: number;
  // Cutoff of the pluck itself: low for the flesh of the finger, high for a nail or a pick.
  brightness: number;
}

// Pole of the one-pole loss filter that makes `high` fade `ratio` times as much as `low`.
function lossPole(low: number, high: number, ratio: number): number {
  const target = ratio * ratio;
  let min = 0;
  let max = 0.99;
  for (let i = 0; i < 40; i++) {
    const d = (min + max) / 2;
    const response = (1 - 2 * d * Math.cos(low) + d * d) / (1 - 2 * d * Math.cos(high) + d * d);
    if (response > target) min = d;
    else max = d;
  }
  return min;
}

// One period of an ideal plucked string (a pulse as wide as the plucking point), rounded and dirtied.
function excitation(length: number, tone: StringTone, rate: number, random: Random): Float32Array {
  const data = new Float32Array(length);
  const width = Math.max(1, Math.round(length * tone.position));
  for (let i = 0; i < length; i++) {
    data[i] = (i < width ? 1 : 0) - width / length + 0.1 * (random() - 0.5);
  }
  return filter(data, lowpass(tone.brightness, 0.6, rate), length);
}

// Karplus-Strong string: a delay line of one period, closed by a loss filter and a tuning all-pass.
export function pluckString(
  frequency: number,
  seconds: number,
  tone: StringTone,
  rate: number,
  random: Random,
): Float32Array {
  const omega = (2 * Math.PI * frequency) / rate;
  const high = (2 * Math.PI * Math.min(rate * 0.4, Math.max(2500, 3 * frequency))) / rate;
  const loss = 1 / tone.treble - 1 / tone.sustain;
  const pole = lossPole(omega, high, 10 ** ((-3 * loss) / frequency));
  const magnitude = (1 - pole) / Math.sqrt(1 - 2 * pole * Math.cos(omega) + pole * pole);
  const gain = Math.min(0.99995, 10 ** (-3 / (frequency * tone.sustain)) / magnitude);

  const lossDelay = Math.atan2(pole * Math.sin(omega), 1 - pole * Math.cos(omega)) / omega;
  const period = rate / frequency - lossDelay;
  const length = Math.floor(period - 0.3);
  const fraction = period - length;
  const allpass = Math.sin(((1 - fraction) * omega) / 2) / Math.sin(((1 + fraction) * omega) / 2);

  const line = excitation(length, tone, rate, random);
  const out = new Float32Array(Math.round(seconds * rate));
  let damped = 0;
  let previousIn = 0;
  let previousOut = 0;
  for (let i = 0, k = 0; i < out.length; i++) {
    const value = line[k];
    out[i] = value;
    damped += (1 - pole) * (value - damped);
    const input = gain * damped;
    previousOut = allpass * (input - previousOut) + previousIn;
    previousIn = input;
    line[k] = previousOut;
    if (++k === length) k = 0;
  }
  return out;
}
