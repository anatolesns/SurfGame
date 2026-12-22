import { Color } from 'three';
import { saturate, smoothstep } from '@src/core/math';
import { coastline } from './coast';
import { createCoastNoise } from './coastNoise';
import { plainWidth, type Relief } from './relief';
import type { TerrainBake } from './terrainBake';

const JUNGLE = new Color(0x1c5230);
const FOREST = new Color(0x3d8a38);
const MEADOW = new Color(0x93b84a);
const CREST = new Color(0xc2c866);
const LAGOON_SIDE = new Color(0x5c9a3a);
const SAND = new Color(0xe8d3a9);
const BASALT = new Color(0x4a3f3a);

// Large color masses of the relief; the shader adds rocks and canopy.
export function paintTerrain(relief: Relief, bake: TerrainBake): Float32Array {
  const { x, z, height } = relief;
  const noise = createCoastNoise(812);
  const colors = new Float32Array(height.length * 3);
  const color = new Color();
  for (let node = 0; node < height.length; node++) {
    const broad = noise.at(x[node], z[node], 420);
    const medium = noise.at(x[node], z[node], 110);
    const altitude = smoothstep(120, 620, height[node]);
    const crest = smoothstep(3, 22, bake.prominence[node] + 6 * medium);
    color.copy(JUNGLE).lerp(FOREST, saturate(0.5 + 0.7 * broad + 0.5 * medium));
    color.lerp(MEADOW, saturate(0.35 * broad + 0.45 * medium + 0.28 * altitude - 0.05));
    color.lerp(CREST, crest * (0.45 + 0.3 * altitude));
    const inland = coastline(x[node]) - z[node];
    const width = plainWidth(x[node]);
    color.lerp(LAGOON_SIDE, 0.75 * (1 - smoothstep(width * 0.6, width * 1.25, inland)));
    const beach = 1 - smoothstep(19, 34, inland + 9 * medium);
    color.lerp(width > 40 ? SAND : BASALT, beach);
    color.toArray(colors, node * 3);
  }
  return colors;
}
