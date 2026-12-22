import { type Material, Mesh } from 'three';
import { COAST_PERIOD, COAST_REACH, coastDelta, coastline } from './coast';
import type { HorizonAt } from './groves';
import { BACK_RANGE, createRelief, FRONT_RANGE, type Relief } from './relief';
import { bakeTerrain } from './terrainBake';
import { paintTerrain } from './terrainColor';
import { terrainChunk, type TerrainLook } from './terrainGeometry';

export interface Terrain {
  meshes: readonly Mesh[];
  // Of the front range, which carries everything built or planted.
  relief: Relief;
  horizonAt: HorizonAt;
  update(travel: number): void;
}

interface Chunk {
  // The coast is seen both ways: there is one copy on each side of the ride.
  near: Mesh;
  far: Mesh;
  center: number;
  halfWidth: number;
}

export function createTerrain(material: Material): Terrain {
  const look = (relief: Relief): TerrainLook => {
    const bake = bakeTerrain(relief);
    return { relief, bake, colors: paintTerrain(relief, bake) };
  };
  const slice = (range: TerrainLook, first: number, end: number, count: number): Chunk[] => {
    const cell = COAST_PERIOD / range.relief.columns;
    const width = (end - first) / count;
    return Array.from({ length: count }, (_, i): Chunk => {
      const geometry = terrainChunk(range, first + i * width, width);
      // The shader curves the coast a little out of these bounds.
      geometry.computeBoundingSphere();
      if (geometry.boundingSphere) geometry.boundingSphere.radius += 60;
      return {
        near: new Mesh(geometry, material),
        far: new Mesh(geometry, material),
        center: (first + (i + 0.5) * width) * cell,
        halfWidth: (width / 2) * cell,
      };
    });
  };
  const front = look(createRelief(FRONT_RANGE));
  const chunks = [
    ...slice(front, 0, FRONT_RANGE.columns, 5),
    // The back range only rises behind the valleys of these columns.
    ...slice(look(createRelief(BACK_RANGE)), 86, 194, 2),
  ];

  const { relief, bake } = front;
  const cell = COAST_PERIOD / relief.columns;
  return {
    meshes: chunks.flatMap(({ near, far }) => [near, far]),
    relief,
    horizonAt(x, z) {
      const row = Math.min(relief.rows - 1, Math.round((coastline(x) - z) / cell));
      const node = row * relief.columns + (Math.round(x / cell) % relief.columns);
      return [bake.horizons[0][node], bake.horizons[1][node]];
    },
    update(travel) {
      for (const { near, far, center, halfWidth } of chunks) {
        const nearest = coastDelta(center, travel);
        const opposite = nearest - Math.sign(nearest || 1) * COAST_PERIOD;
        near.position.x = nearest - center;
        far.position.x = opposite - center;
        far.visible = Math.abs(opposite) - halfWidth < COAST_REACH;
      }
    },
  };
}
