import { createNoise } from '@src/core/noise';
import { COAST_PERIOD } from './coast';

export interface CoastNoise {
  // Gradient noise in [-1, 1] that repeats with the coast. `scale` is the feature size in meters.
  at(x: number, z: number, scale: number): number;
  fbm(x: number, z: number, scale: number, octaves: number): number;
}

// Noise read on a cylinder whose circumference is the coast period.
export function createCoastNoise(seed: number): CoastNoise {
  const { noise3 } = createNoise(seed);

  function at(x: number, z: number, scale: number): number {
    const angle = (x / COAST_PERIOD) * 2 * Math.PI;
    const radius = COAST_PERIOD / (2 * Math.PI * scale);
    return noise3(Math.cos(angle) * radius, Math.sin(angle) * radius, z / scale);
  }

  function fbm(x: number, z: number, scale: number, octaves: number): number {
    let sum = 0;
    let total = 0;
    let weight = 1;
    for (let i = 0; i < octaves; i++) {
      sum += weight * at(x, z + i * 517.3, scale);
      total += weight;
      weight *= 0.5;
      scale *= 0.49;
    }
    return sum / total;
  }

  return { at, fbm };
}
