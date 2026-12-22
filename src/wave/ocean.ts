import {
  type Color,
  DataTexture,
  DoubleSide,
  FloatType,
  type IUniform,
  Mesh,
  NearestFilter,
  RGBAFormat,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  type WebGLRenderer,
} from 'three';
import { type Ambience } from '@src/world/ambience';
import { type SkyUniforms } from '@src/world/sky';
import { chopAt } from '@src/wave/chop';
import { CREST, type CrestMap, createCrestMap, sampleCrest } from '@src/wave/crest';
import { createOceanGeometry } from '@src/wave/oceanGeometry';
import { oceanFragment, oceanVertex } from '@src/wave/oceanShader';
import { buildProfileTable, type ProfileTable, sampleProfile } from '@src/wave/profile';
import { createWaterTextures } from '@src/wave/waterTextures';

export interface Ocean {
  readonly mesh: Mesh;
  readonly profile: ProfileTable;
  readonly crest: CrestMap;
  readonly foam: Texture;
  // Distance along the water skin, in meters: with the climb removed, it sticks to the water.
  waterY(u: number, skin: number): number;
  // Height of the open water on the shore side of the wave, as drawn.
  heightAt(x: number, z: number): number;
  readonly uniforms: { uWaterThin: IUniform<Color> };
  setAmbience(ambience: Ambience): void;
  // Sends the crest map to the graphics card. `travel` and `climb` are the meters of water that
  // went by along the coast and up the face since the start.
  update(travel: number, climb: number): void;
  // Contact shading under the board. `contact` is 0 when it is off the water.
  setBoard(position: Vector3, forward: Vector3, contact: number): void;
}

function floatTexture(data: Float32Array<ArrayBuffer>, width: number, height: number): DataTexture {
  const texture = new DataTexture(data, width, height, RGBAFormat, FloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createOcean(
  renderer: WebGLRenderer,
  ambience: Ambience,
  sky: SkyUniforms,
  trail: Texture,
): Ocean {
  const profile = buildProfileTable();
  const crest = createCrestMap(profile);
  const crestTexture = floatTexture(crest.data, CREST.samples, 1);
  const textures = createWaterTextures(renderer);
  const cell = new Float32Array(4);

  const uniforms = {
    ...sky,
    uProfile: { value: floatTexture(profile.data, profile.columns, profile.rows) },
    uCrest: { value: crestTexture },
    uRipples: { value: textures.ripples },
    uFoam: { value: textures.foam },
    uTrail: { value: trail },
    uBoard: { value: new Vector4() },
    uBoardForward: { value: new Vector3(1, 0, 0) },
    uFlow: { value: new Vector2() },
    uAmbientSky: { value: ambience.ambientSky },
    uAmbientGround: { value: ambience.ambientGround },
    uWaterDeep: { value: ambience.waterDeep },
    uWaterMid: { value: ambience.waterMid },
    uWaterThin: { value: ambience.waterThin },
    uFoamColor: { value: ambience.foam },
    uHazeDensity: { value: ambience.hazeDensity },
    uBioluminescence: { value: ambience.bioluminescence },
  };
  const water = {
    uniforms,
    vertexShader: oceanVertex,
    fragmentShader: oceanFragment,
    side: DoubleSide,
  };
  const mesh = new Mesh(createOceanGeometry(), [
    new ShaderMaterial(water),
    new ShaderMaterial({ ...water, alphaToCoverage: true }),
  ]);
  mesh.frustumCulled = false;

  return {
    mesh,
    uniforms,
    profile,
    crest,
    foam: textures.foam,
    waterY(u, skin) {
      sampleProfile(profile, sampleCrest(crest.data, u, 0), skin, cell);
      return cell[3] * sampleCrest(crest.data, u, 1);
    },
    heightAt(x, z) {
      sampleProfile(profile, sampleCrest(crest.data, x, 0), 0, cell);
      const height = sampleCrest(crest.data, x, 1);
      const beyond = Math.min(0, z - cell[0] * height - sampleCrest(crest.data, x, 2));
      const { x: travel, y: climb } = uniforms.uFlow.value;
      const time = sky.uTime.value;
      return cell[1] * height + chopAt(x + travel, cell[3] * height + beyond + climb, z, time);
    },
    setAmbience(next) {
      uniforms.uAmbientSky.value = next.ambientSky;
      uniforms.uAmbientGround.value = next.ambientGround;
      uniforms.uWaterDeep.value = next.waterDeep;
      uniforms.uWaterMid.value = next.waterMid;
      uniforms.uWaterThin.value = next.waterThin;
      uniforms.uFoamColor.value = next.foam;
      uniforms.uHazeDensity.value = next.hazeDensity;
      uniforms.uBioluminescence.value = next.bioluminescence;
    },
    update(travel, climb) {
      crestTexture.needsUpdate = true;
      uniforms.uFlow.value.set(travel, -climb);
    },
    setBoard(position, forward, contact) {
      uniforms.uBoard.value.set(position.x, position.y, position.z, contact);
      uniforms.uBoardForward.value.copy(forward);
    },
  };
}
