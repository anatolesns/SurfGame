export function rms(data: Float32Array, start = 0, end = data.length): number {
  let sum = 0;
  for (let i = start; i < end; i++) sum += data[i] * data[i];
  return Math.sqrt(sum / Math.max(1, end - start));
}

export function peak(data: Float32Array): number {
  let max = 0;
  for (const value of data) max = Math.max(max, Math.abs(value));
  return max;
}

export function scale(data: Float32Array, gain: number): Float32Array {
  for (let i = 0; i < data.length; i++) data[i] *= gain;
  return data;
}

// Raised-cosine ramps, in samples.
export function fade(data: Float32Array, fadeIn: number, fadeOut: number): Float32Array {
  for (let i = 0; i < Math.min(fadeIn, data.length); i++) {
    data[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeIn);
  }
  for (let i = 0; i < Math.min(fadeOut, data.length); i++) {
    data[data.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeOut);
  }
  return data;
}

export function add(target: Float32Array, source: Float32Array, gain = 1, offset = 0): void {
  const end = Math.min(source.length, target.length - offset);
  for (let i = 0; i < end; i++) target[offset + i] += gain * source[i];
}

export function saturate(data: Float32Array, drive: number): Float32Array {
  const norm = 1 / Math.tanh(drive);
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(drive * data[i]) * norm;
  return data;
}
