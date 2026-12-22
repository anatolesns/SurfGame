import {
  type BufferGeometry,
  type Color,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  type Matrix4,
} from 'three';
import { coastDelta } from './coast';
import { shoreTree } from './lumps';
import { farPalm, nearPalm } from './palm';

export interface Plant {
  matrix: Matrix4;
  color: Color;
  // Baked horizon of the relief toward the two reference azimuths.
  horizon: readonly [number, number];
  // From 0, kept until the horizon, to 1, the first to shrink with distance.
  rank: number;
}

export interface Flora {
  meshes: readonly InstancedMesh[];
  update(travel: number): void;
}

// Meters travelled between two selections of the plants to draw.
const STRIDE = 30;
// Up to this distance every plant is there. Farther, the coast is seen at a grazing angle and
// fewer and fewer are enough. The shader makes them grow as they come closer.
export const FULL_FLORA = 800;

interface Stand {
  mesh: InstancedMesh;
  clear(): void;
  add(plant: Plant): void;
  upload(): void;
}

function createStand(geometry: BufferGeometry, material: Material, capacity: number): Stand {
  const mesh = new InstancedMesh(geometry, material, capacity);
  // Instances are moved along the coast by the shader.
  mesh.frustumCulled = false;
  const colors = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  const horizons = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  mesh.instanceColor = colors;
  geometry.setAttribute('horizon', horizons);
  return {
    mesh,
    clear() {
      mesh.count = 0;
    },
    add({ matrix, color, horizon, rank }) {
      const i = mesh.count++;
      matrix.toArray(mesh.instanceMatrix.array, i * 16);
      color.toArray(colors.array, i * 3);
      horizons.setXYZ(i, horizon[0], horizon[1], rank);
    },
    upload() {
      mesh.instanceMatrix.needsUpdate = true;
      colors.needsUpdate = true;
      horizons.needsUpdate = true;
    },
  };
}

// All the vegetation in three draw calls: feathered palms around the camera, light ones beyond,
// and the trees of the shore. The selection is refreshed every few meters.
export function createFlora(
  shore: { palms: readonly Plant[]; trees: readonly Plant[] },
  motuPalms: readonly Plant[],
  material: Material,
): Flora {
  const near = createStand(nearPalm(), material, motuPalms.length);
  const far = createStand(farPalm(), material, motuPalms.length + shore.palms.length);
  const trees = createStand(shoreTree(), material, shore.trees.length);
  const stands = [near, far, trees];
  let shownAt = Number.POSITIVE_INFINITY;

  const distanceTo = (plant: Plant, travel: number) =>
    Math.abs(coastDelta(plant.matrix.elements[12], travel));
  const addShore = (stand: Stand, plants: readonly Plant[], travel: number) => {
    for (const plant of plants) {
      const distance = Math.max(FULL_FLORA, distanceTo(plant, travel) - STRIDE);
      if (plant.rank < (FULL_FLORA / distance) ** 2) stand.add(plant);
    }
  };

  return {
    meshes: stands.map(({ mesh }) => mesh),
    update(travel) {
      if (Math.abs(travel - shownAt) < STRIDE) return;
      shownAt = travel;
      for (const stand of stands) stand.clear();
      for (const plant of motuPalms) {
        (distanceTo(plant, travel) < 400 ? near : far).add(plant);
      }
      addShore(far, shore.palms, travel);
      addShore(trees, shore.trees, travel);
      for (const stand of stands) stand.upload();
    },
  };
}
