import type { Random } from '@src/core/random';
import { inverseFft } from './fft';

export interface PadTone {
  // Strength of a harmonic, given its rank and its frequency.
  partial(rank: number, frequency: number): number;
  // Width of each harmonic, in cents: the size of the imaginary ensemble.
  spread: number;
}

// PADsynth (Paul Nasca): every harmonic is a bell of random-phase partials in one large spectrum.
// The result is a perfectly seamless loop that sounds like many players at once.
export function padLoop(
  frequency: number,
  length: number,
  tone: PadTone,
  rate: number,
  random: Random,
): Float32Array {
  const re = new Float64Array(length);
  const im = new Float64Array(length);
  const widen = 2 ** (tone.spread / 1200) - 1;
  for (let rank = 1; rank * frequency < rate * 0.45; rank++) {
    const center = rank * frequency;
    const strength = tone.partial(rank, center);
    if (strength < 0.0004) continue;
    const width = (widen * center * length) / rate;
    const bin = (center * length) / rate;
    const reach = Math.ceil(width * 2.5) + 1;
    for (let k = Math.max(1, Math.round(bin) - reach); k <= Math.round(bin) + reach; k++) {
      const distance = (k - bin) / Math.max(0.7, width);
      const amplitude = (strength * Math.exp(-distance * distance)) / Math.sqrt(1 + width);
      const phase = 2 * Math.PI * random();
      re[k] += amplitude * Math.cos(phase);
      im[k] += amplitude * Math.sin(phase);
    }
  }
  inverseFft(re, im);
  return Float32Array.from(re);
}
