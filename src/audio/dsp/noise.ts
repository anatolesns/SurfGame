import { type Random } from '@src/core/random';

export function whiteNoise(length: number, random: Random): Float32Array {
  const data = new Float32Array(length);
  for (let i = 0; i < length; i++) data[i] = random() * 2 - 1;
  return data;
}

export function gaussian(random: Random): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

// Smooth random curve of about unit variance that wraps around, with a knot every `spacing`.
export function drift(length: number, spacing: number, random: Random): Float32Array {
  const count = Math.max(4, Math.round(length / spacing));
  const knots = Array.from({ length: count }, () => gaussian(random));
  const data = new Float32Array(length);
  for (let k = 0; k < count; k++) {
    const a = knots[(k + count - 1) % count];
    const b = knots[k];
    const c = knots[(k + 1) % count];
    const d = knots[(k + 2) % count];
    const start = Math.ceil((k * length) / count);
    const end = Math.min(length, Math.ceil(((k + 1) * length) / count));
    for (let i = start; i < end; i++) {
      const t = (i * count) / length - k;
      const cubic = 2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a);
      data[i] = b + 0.5 * t * (c - a + t * cubic);
    }
  }
  return data;
}
