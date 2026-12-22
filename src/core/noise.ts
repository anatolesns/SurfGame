import { createRandom } from '@src/core/random';

export interface Noise {
  // Gradient noise, roughly in [-1, 1].
  noise2(x: number, y: number): number;
  noise3(x: number, y: number, z: number): number;
  // Sum of octaves, roughly in [-1, 1].
  fbm2(x: number, y: number, octaves: number): number;
  // Sharp crests, in [0, 1].
  ridged2(x: number, y: number, octaves: number): number;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function mix(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export function createNoise(seed: number): Noise {
  const random = createRandom(seed);
  const table = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [table[i], table[j]] = [table[j], table[i]];
  }
  const perm = new Uint8Array(512).map((_, i) => table[i & 255]);

  function gradient(hash: number, x: number, y: number, z: number): number {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  function noise3(x: number, y: number, z: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const xf = x - xi;
    const yf = y - yi;
    const zf = z - zi;
    const u = fade(xf);
    const v = fade(yf);
    const w = fade(zf);
    const X = xi & 255;
    const Y = yi & 255;
    const Z = zi & 255;
    const a = perm[X] + Y;
    const b = perm[X + 1] + Y;
    const aa = perm[a & 255] + Z;
    const ab = perm[(a + 1) & 255] + Z;
    const ba = perm[b & 255] + Z;
    const bb = perm[(b + 1) & 255] + Z;
    return mix(
      mix(
        mix(gradient(perm[aa], xf, yf, zf), gradient(perm[ba], xf - 1, yf, zf), u),
        mix(gradient(perm[ab], xf, yf - 1, zf), gradient(perm[bb], xf - 1, yf - 1, zf), u),
        v,
      ),
      mix(
        mix(gradient(perm[aa + 1], xf, yf, zf - 1), gradient(perm[ba + 1], xf - 1, yf, zf - 1), u),
        mix(
          gradient(perm[ab + 1], xf, yf - 1, zf - 1),
          gradient(perm[bb + 1], xf - 1, yf - 1, zf - 1),
          u,
        ),
        v,
      ),
      w,
    );
  }

  function noise2(x: number, y: number): number {
    return noise3(x, y, 0.5);
  }

  function fbm2(x: number, y: number, octaves: number): number {
    let sum = 0;
    let amplitude = 0.5;
    let total = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amplitude * noise2(x, y);
      total += amplitude;
      amplitude *= 0.5;
      x = x * 2.02 + 17.3;
      y = y * 2.02 - 9.1;
    }
    return sum / total;
  }

  function ridged2(x: number, y: number, octaves: number): number {
    let sum = 0;
    let amplitude = 0.5;
    let total = 0;
    let weight = 1;
    for (let i = 0; i < octaves; i++) {
      const ridge = 1 - Math.min(1, Math.abs(noise2(x, y)) * 1.6);
      const signal = ridge * ridge * weight;
      sum += amplitude * signal;
      total += amplitude;
      weight = Math.min(1, Math.max(0, signal * 1.8));
      amplitude *= 0.5;
      x = x * 2.03 + 31.7;
      y = y * 2.03 + 11.9;
    }
    return sum / total;
  }

  return { noise2, noise3, fbm2, ridged2 };
}
