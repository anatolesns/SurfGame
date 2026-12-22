import { bandpass, filter } from './filters';

// [frequency, Q, gain] of the wood and air resonances of an instrument body.
export type Mode = [number, number, number];

// Adds the resonances to the direct sound of the string.
export function resonate(
  data: Float32Array,
  modes: Mode[],
  direct: number,
  rate: number,
): Float32Array {
  const out = data.slice();
  for (let i = 0; i < out.length; i++) out[i] *= direct;
  for (const [frequency, q, gain] of modes) {
    const mode = filter(data.slice(), bandpass(frequency, q, rate));
    for (let i = 0; i < out.length; i++) out[i] += gain * mode[i];
  }
  return out;
}
