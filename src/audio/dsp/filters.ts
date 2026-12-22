export interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function normalized(
  b0: number,
  b1: number,
  b2: number,
  a0: number,
  a1: number,
  a2: number,
): Biquad {
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

export function lowpass(frequency: number, q: number, rate: number): Biquad {
  const w = (2 * Math.PI * Math.min(frequency, rate * 0.49)) / rate;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  return normalized((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + alpha, -2 * c, 1 - alpha);
}

export function highpass(frequency: number, q: number, rate: number): Biquad {
  const w = (2 * Math.PI * frequency) / rate;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  return normalized((1 + c) / 2, -1 - c, (1 + c) / 2, 1 + alpha, -2 * c, 1 - alpha);
}

// Unit gain at the center frequency.
export function bandpass(frequency: number, q: number, rate: number): Biquad {
  const w = (2 * Math.PI * Math.min(frequency, rate * 0.49)) / rate;
  const alpha = Math.sin(w) / (2 * q);
  return normalized(alpha, 0, -alpha, 1 + alpha, -2 * Math.cos(w), 1 - alpha);
}

export function peaking(frequency: number, q: number, gainDb: number, rate: number): Biquad {
  const w = (2 * Math.PI * frequency) / rate;
  const a = 10 ** (gainDb / 40);
  const alpha = Math.sin(w) / (2 * q);
  const c = -2 * Math.cos(w);
  return normalized(1 + alpha * a, c, 1 - alpha * a, 1 + alpha / a, c, 1 - alpha / a);
}

// In place. With `warmup`, the end of the data is fed first: a loop then comes out seamless.
export function filter(data: Float32Array, c: Biquad, warmup = 0): Float32Array {
  const { b0, b1, b2, a1, a2 } = c;
  let z1 = 0;
  let z2 = 0;
  for (let i = data.length - Math.min(warmup, data.length); i < data.length; i++) {
    const y = b0 * data[i] + z1;
    z1 = b1 * data[i] - a1 * y + z2;
    z2 = b2 * data[i] - a2 * y;
  }
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    data[i] = y;
  }
  return data;
}
