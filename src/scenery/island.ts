import { Group, Mesh } from 'three';
import { COAST_PERIOD, coastline } from './coast';
import { createCoastMaterial } from './coastMaterial';
import { createCoastUniforms, updateCoastUniforms } from './coastUniforms';
import { buildCoastVeils } from './coastVeils';
import { createDetailTexture } from './detailTexture';
import { createFarIsland } from './farIsland';
import { createFlora } from './flora';
import { plantMotus, plantShore } from './groves';
import { motuLayout } from './motuLayout';
import { createNightLights } from './nightLights';
import { buildProps } from './props';
import { createTerrain } from './terrain';
import { createTerrainMaterial } from './terrainMaterial';
import type { Island } from './types';
import { createVeilMaterial } from './veilMaterial';

export function createIsland(): Island {
  const uniforms = createCoastUniforms(createDetailTexture());
  const material = createCoastMaterial(uniforms);
  const motus = motuLayout();
  const terrain = createTerrain(createTerrainMaterial(uniforms));
  const flora = createFlora(
    plantShore(terrain.relief, terrain.horizonAt),
    plantMotus(motus),
    material,
  );
  const { geometry, lights, lamp } = buildProps(terrain.relief, motus);
  const props = new Mesh(geometry, material);
  const veils = new Mesh(buildCoastVeils(terrain.relief), createVeilMaterial(uniforms));
  const nightLights = createNightLights(lights, lamp, uniforms);
  // The shader brings their parts to the side the camera looks at.
  for (const mesh of [props, veils, nightLights]) mesh.frustumCulled = false;
  const farIsland = createFarIsland();

  const group = new Group();
  group.add(...terrain.meshes, ...flora.meshes, props, veils, nightLights, farIsland.mesh);
  return {
    group,
    period: COAST_PERIOD,
    coastline,
    update(frame) {
      updateCoastUniforms(uniforms, frame);
      terrain.update(frame.travel);
      flora.update(frame.travel);
      farIsland.update(frame.ambience);
      nightLights.visible = uniforms.night.value > 0.01;
    },
  };
}
