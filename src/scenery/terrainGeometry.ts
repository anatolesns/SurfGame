import { BufferAttribute, BufferGeometry } from 'three';
import { COAST_PERIOD, COAST_REACH } from './coast';
import type { Relief } from './relief';
import type { TerrainBake } from './terrainBake';

// Under water, seaward of the first row: hides the bottom of the beach behind the waves.
const SKIRT = { seaward: 45, height: -4 };

export interface TerrainLook {
  relief: Relief;
  bake: TerrainBake;
  // Linear RGB per node.
  colors: Float32Array;
}

// Strip of terrain, without the slopes that no point of the wave can see.
export function terrainChunk(
  { relief, bake, colors }: TerrainLook,
  firstColumn: number,
  columnCount: number,
): BufferGeometry {
  const { columns, rows, x, z, height } = relief;
  const stride = columnCount + 1;
  const count = stride * (rows + 1);
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const baked = new Float32Array(count * 4);
  for (let row = 0; row <= rows; row++) {
    for (let i = 0; i < stride; i++) {
      const column = firstColumn + i;
      const node = Math.max(0, row - 1) * columns + (column % columns);
      const v = row * stride + i;
      position[v * 3] = x[node] + (column >= columns ? COAST_PERIOD : 0);
      position[v * 3 + 1] = row === 0 ? SKIRT.height : height[node];
      position[v * 3 + 2] = z[node] + (row === 0 ? SKIRT.seaward : 0);
      color.set(colors.subarray(node * 3, node * 3 + 3), v * 3);
      baked[v * 4] = bake.horizons[0][node];
      baked[v * 4 + 1] = bake.horizons[1][node];
      baked[v * 4 + 2] = bake.openness[node];
      baked[v * 4 + 3] = 0.6 * bake.mist[node];
    }
  }

  const normal = new Float32Array(count * 3);
  const index: number[] = [];
  const addTriangle = (a: number, b: number, c: number) => {
    const px = position[a * 3];
    const py = position[a * 3 + 1];
    const pz = position[a * 3 + 2];
    const ux = position[b * 3] - px;
    const uy = position[b * 3 + 1] - py;
    const uz = position[b * 3 + 2] - pz;
    const vx = position[c * 3] - px;
    const vy = position[c * 3 + 1] - py;
    const vz = position[c * 3 + 2] - pz;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const corner of [a, b, c]) {
      normal[corner * 3] += nx;
      normal[corner * 3 + 1] += ny;
      normal[corner * 3 + 2] += nz;
    }
    // The eye slides along the wave, 20 m above it at most: testing the best end is enough.
    const facing = ny * (20 - py) - nz * pz;
    if (facing + Math.abs(nx) * COAST_REACH > 0) index.push(a, b, c);
  };
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < columnCount; i++) {
      const a = row * stride + i;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      const y = (v: number) => position[v * 3 + 1];
      // Split along the flattest diagonal so that crests and gullies stay sharp.
      if (Math.abs(y(a) - y(d)) < Math.abs(y(b) - y(c))) {
        addTriangle(a, b, d);
        addTriangle(a, d, c);
      } else {
        addTriangle(a, b, c);
        addTriangle(b, d, c);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('color', new BufferAttribute(color, 3));
  geometry.setAttribute('bake', new BufferAttribute(baked, 4));
  geometry.setIndex(index);
  geometry.normalizeNormals();
  return geometry;
}
