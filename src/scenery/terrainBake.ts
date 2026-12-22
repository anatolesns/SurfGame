import { clamp, saturate, smoothstep } from '@src/core/math';
import { COAST_PERIOD, coastline } from './coast';
import { BAKED_AZIMUTHS } from './coastUniforms';
import { blur, localMaximum } from './gridFilter';
import type { Relief } from './relief';

export interface TerrainBake {
  // Tangent of the horizon seen from each node toward the two baked sun azimuths.
  horizons: readonly [Float32Array, Float32Array];
  // 1 in the open, lower at the bottom of the valleys.
  openness: Float32Array;
  // Meters above (crests) or below (valleys) the surrounding relief.
  prominence: Float32Array;
  // How much mist lingers at each node, 0 to 1.
  mist: Float32Array;
}

function horizonTangents(relief: Relief, azimuth: number): Float32Array {
  const { columns, rows, height } = relief;
  const cell = COAST_PERIOD / columns;
  const shores = Float32Array.from({ length: columns }, (_, i) => coastline(i * cell) / cell);
  const near = localMaximum(height, columns, rows, 1);
  const far = localMaximum(height, columns, rows, 3);
  const marches: { column: number; row: number; inverse: number; source: Float32Array }[] = [];
  for (let distance = 14; distance < 1700; distance *= 1.33) {
    marches.push({
      column: Math.round((Math.cos(azimuth) * distance) / cell),
      row: (Math.sin(azimuth) * distance) / cell,
      inverse: 1 / distance,
      source: distance < 60 ? height : distance < 300 ? near : far,
    });
  }
  const result = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const node = row * columns + column;
      const base = height[node];
      let best = 0;
      for (const march of marches) {
        const c = (column + march.column) % columns;
        // Rows follow the waterline, hence the correction between both columns.
        const r = Math.round(row - march.row + shores[c] - shores[column]);
        if (r < 0) break;
        if (r >= rows) continue;
        const tangent = (march.source[r * columns + c] - base) * march.inverse;
        if (tangent > best) best = tangent;
      }
      result[node] = best;
    }
  }
  // The foot of a cliff shares its shade, or light creeping over the sea would leave spots on it.
  for (let node = 0; node < 4 * columns; node++) {
    result[node] = Math.max(result[node], result[node + 4 * columns]);
  }
  return blur(result, columns, rows, 1);
}

export function bakeTerrain(relief: Relief): TerrainBake {
  const { columns, rows, height } = relief;
  const narrow = blur(height, columns, rows, 3);
  const wide = blur(blur(height, columns, rows, 9), columns, rows, 6);
  const openness = new Float32Array(height.length);
  const prominence = new Float32Array(height.length);
  const mist = new Float32Array(height.length);
  for (let node = 0; node < height.length; node++) {
    const fine = height[node] - narrow[node];
    const broad = height[node] - wide[node];
    prominence[node] = fine;
    openness[node] = saturate(0.8 + clamp(fine / 60, -0.45, 0.2) + clamp(broad / 420, -0.35, 0.15));
    mist[node] =
      smoothstep(20, -70, broad) *
      smoothstep(15, 70, height[node]) *
      smoothstep(300, 90, height[node]);
  }
  return {
    horizons: [
      horizonTangents(relief, BAKED_AZIMUTHS[0]),
      horizonTangents(relief, BAKED_AZIMUTHS[1]),
    ],
    openness,
    prominence,
    mist: blur(mist, columns, rows, 3),
  };
}
