import { modulo } from '@src/core/math';

export const COAST_PERIOD = 5200;
// Farthest landmark seen along the coast. Beyond, it has sunk under the horizon.
export const COAST_REACH = 4300;

const POINTS_AND_BAYS: readonly { x: number; reach: number; seaward: number }[] = [
  { x: 430, reach: 420, seaward: -50 },
  { x: 850, reach: 200, seaward: 34 },
  { x: 1190, reach: 290, seaward: -44 },
  { x: 1800, reach: 330, seaward: 22 },
  { x: 2150, reach: 200, seaward: -18 },
  { x: 2480, reach: 230, seaward: 62 },
  { x: 2830, reach: 200, seaward: -30 },
  { x: 3260, reach: 330, seaward: 46 },
  { x: 3640, reach: 190, seaward: -46 },
  { x: 3960, reach: 150, seaward: 54 },
  { x: 4460, reach: 430, seaward: -56 },
  { x: 5010, reach: 230, seaward: 22 },
];

// Shortest signed distance from `center` to `x` along the periodic coast.
export function coastDelta(x: number, center: number): number {
  return modulo(x - center + COAST_PERIOD / 2, COAST_PERIOD) - COAST_PERIOD / 2;
}

// Smooth bump: 1 at `center`, 0 beyond `reach`.
export function coastBump(x: number, center: number, reach: number): number {
  const k = Math.max(0, 1 - Math.abs(coastDelta(x, center)) / reach);
  return k * k * (3 - 2 * k);
}

export function coastline(x: number): number {
  const turn = (x / COAST_PERIOD) * 2 * Math.PI;
  let z = -364 + 5 * Math.sin(6 * turn + 1.3) + 3 * Math.sin(17 * turn + 0.4);
  for (const { x: center, reach, seaward } of POINTS_AND_BAYS) {
    z += seaward * coastBump(x, center, reach);
  }
  return z;
}
