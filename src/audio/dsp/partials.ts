export interface Partial {
  frequency: number;
  gain: number;
  // Seconds to lose 60 dB.
  decay: number;
  phase?: number;
}

// Adds a decaying sine with a two-term recurrence, far cheaper than calling sin().
export function addPartial(out: Float32Array, partial: Partial, rate: number): void {
  const { frequency, gain, decay, phase = 0 } = partial;
  if (frequency > rate * 0.45) return;
  const keep = 10 ** (-3 / (decay * rate));
  const step = (2 * Math.PI * frequency) / rate;
  const a = 2 * keep * Math.cos(step);
  const b = keep * keep;
  let previous = (gain * Math.sin(phase - step)) / keep;
  let current = gain * Math.sin(phase);
  const end = Math.min(out.length, Math.ceil(decay * 1.6 * rate));
  for (let i = 0; i < end; i++) {
    out[i] += current;
    const next = a * current - b * previous;
    previous = current;
    current = next;
  }
}
