import { clamp, lerp, modulo, smoothstep } from '@src/core/math';
import { createRandom } from '@src/core/random';
import { COAST_PERIOD, coastBump, coastline } from './coast';
import { createCoastNoise } from './coastNoise';
import { erode } from './erosion';
import { blur, localMaximum } from './gridFilter';
import { BACK_CRESTS, createMassifs, type Crest, FRONT_CRESTS } from './massifs';

export interface Relief {
  // Regular grid of square cells, slightly shaken. It wraps along columns, and its rows follow the
  // waterline from `start` meters inland.
  columns: number;
  rows: number;
  start: number;
  x: Float32Array;
  z: Float32Array;
  height: Float32Array;
  heightAt(x: number, z: number): number;
}

interface ReliefPlan {
  columns: number;
  rows: number;
  start: number;
  crests: readonly Crest[];
}

export const FRONT_RANGE: ReliefPlan = { columns: 520, rows: 118, start: 0, crests: FRONT_CRESTS };
export const BACK_RANGE: ReliefPlan = { columns: 208, rows: 30, start: 940, crests: BACK_CRESTS };

// Rock terrace that carries the lighthouse.
export const LIGHTHOUSE = { x: 3962, z: coastline(3962) - 44, altitude: 27 };

// Width of the flat land between the waterline and the first slopes.
export function plainWidth(x: number): number {
  return Math.max(
    4,
    125 +
      70 * coastBump(x, 430, 420) +
      50 * coastBump(x, 2480, 300) +
      40 * coastBump(x, 4480, 420) -
      190 * coastBump(x, 3230, 460) -
      150 * coastBump(x, 3960, 190),
  );
}

function plainHeight(inland: number): number {
  if (inland < 0) return Math.max(-9, inland * 0.09);
  return 3.4 * (1 - Math.exp(-inland / 16)) + inland * 0.03;
}

export function createRelief({ columns, rows, start, crests }: ReliefPlan): Relief {
  const noise = createCoastNoise(4021);
  const random = createRandom(77);
  const massifHeight = createMassifs(crests);
  const cell = COAST_PERIOD / columns;
  const count = columns * rows;
  const x = new Float32Array(count);
  const z = new Float32Array(count);
  const height = new Float32Array(count);
  const target = new Float32Array(count);
  const uplift = new Float32Array(count);
  const strength = new Float32Array(count);
  const fixed = new Uint8Array(count);

  for (let column = 0; column < columns; column++) {
    const shore = coastline(column * cell);
    const width = plainWidth(column * cell);
    for (let row = 0; row < rows; row++) {
      const node = row * columns + column;
      const shake = cell * 0.62 * smoothstep(1, 6, start / cell + row);
      x[node] = column * cell + (random() - 0.5) * shake;
      z[node] = shore - start - row * cell + (random() - 0.5) * shake;
      const wx =
        x[node] + 26 * noise.at(x[node], z[node], 220) + 12 * noise.at(x[node], z[node] + 900, 80);
      const wz =
        z[node] +
        26 * noise.at(x[node], z[node] - 700, 220) +
        12 * noise.at(x[node], z[node] + 400, 80);
      target[node] = massifHeight(wx, wz);
      height[node] = target[node] * (0.6 + 0.12 * noise.fbm(x[node], z[node], 60, 2));
      uplift[node] = target[node] * 0.018;
      strength[node] = 0.05 * (1 + 0.5 * noise.at(x[node], z[node], 140));
      const mouth = width * (1 + 0.35 * noise.at(x[node], 0, 170));
      const last = row === rows - 1;
      fixed[node] = last || row === 0 || shore - z[node] <= mouth ? 1 : 0;
      if (fixed[node] === 1) height[node] = last ? target[node] * 0.4 : 0;
    }
  }
  const field = { columns, rows, height, x, z, period: COAST_PERIOD };
  const settings = { uplift, strength, maxSlope: 3, fixed };
  // Erosion lowers the summits and fills the plains: this brings back the altitudes of the plan.
  const matchTarget = () => {
    const envelope = (values: Float32Array) =>
      blur(localMaximum(values, columns, rows, 5), columns, rows, 4);
    const wanted = envelope(target);
    const actual = envelope(height);
    for (let node = 0; node < count; node++) {
      height[node] *= clamp((wanted[node] + 6) / (actual[node] + 6), 0.2, 2);
    }
  };
  erode(field, { ...settings, steps: 30 });
  matchTarget();
  erode(field, { ...settings, steps: 8 });
  matchTarget();
  for (let node = 0; node < count; node++) {
    height[node] += plainHeight(coastline(x[node]) - z[node]);
    const away = Math.hypot(x[node] - LIGHTHOUSE.x, z[node] - LIGHTHOUSE.z);
    height[node] = lerp(LIGHTHOUSE.altitude, height[node], smoothstep(17, 46, away));
  }

  function heightAt(px: number, pz: number): number {
    const inland = coastline(px) - pz;
    if (inland <= start) return plainHeight(inland);
    const column = modulo(px, COAST_PERIOD) / cell;
    const c0 = Math.floor(column) % columns;
    const c1 = (c0 + 1) % columns;
    const r = clamp((inland - start) / cell, 0, rows - 1.001);
    const r0 = Math.floor(r) * columns;
    const u = column - Math.floor(column);
    return lerp(
      lerp(height[r0 + c0], height[r0 + c1], u),
      lerp(height[r0 + columns + c0], height[r0 + columns + c1], u),
      r - Math.floor(r),
    );
  }

  return { columns, rows, start, x, z, height, heightAt };
}
