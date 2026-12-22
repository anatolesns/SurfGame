import { type Color, type Mesh, type Texture, type Vector3, type WebGLRenderer } from 'three';
import { type Ambience, type AmbienceId, createAmbience } from '@src/world/ambience';
import { createCloudNoise } from '@src/world/cloudNoise';
import { createSkyBake, type SkyBake } from '@src/world/skyBake';
import { createSkyDome } from '@src/world/skyDome';

// Shared by reference with every material that reflects the sky.
export interface SkyUniforms {
  uSkyFrom: { value: Texture | null };
  uSkyTo: { value: Texture | null };
  uSkyMix: { value: number };
  uSunDirection: { value: Vector3 };
  uSunColor: { value: Color };
  uSkyGlow: { value: Color };
  uStars: { value: number };
  uTime: { value: number };
}

export interface Sky {
  readonly dome: Mesh;
  readonly uniforms: SkyUniforms;
  // Queues a sky; `work` then bakes a few tiles per call so the frame rate does not suffer.
  request(id: AmbienceId): void;
  work(tiles: number): void;
  isReady(id: AmbienceId): boolean;
  show(from: AmbienceId, to: AmbienceId, mix: number, ambience: Ambience): void;
}

export function createSky(renderer: WebGLRenderer, ambience: Ambience): Sky {
  const noise = createCloudNoise(renderer);
  const bakes = new Map<AmbienceId, { bake: SkyBake; ready: boolean }>();
  const uniforms: SkyUniforms = {
    uSkyFrom: { value: null },
    uSkyTo: { value: null },
    uSkyMix: { value: 0 },
    uSunDirection: { value: ambience.sunDirection },
    uSunColor: { value: ambience.sunColor },
    uSkyGlow: { value: ambience.skyGlow },
    uStars: { value: ambience.stars },
    uTime: { value: 0 },
  };

  return {
    dome: createSkyDome({ ...uniforms }),
    uniforms,
    request(id) {
      if (bakes.has(id)) return;
      bakes.set(id, { bake: createSkyBake(renderer, id, createAmbience(id), noise), ready: false });
    },
    work(tiles) {
      for (const entry of bakes.values()) {
        if (entry.ready) continue;
        entry.ready = entry.bake.advance(tiles);
        return;
      }
    },
    isReady: (id) => bakes.get(id)?.ready ?? false,
    show(from, to, mix, next) {
      uniforms.uSkyFrom.value = bakes.get(from)?.bake.texture ?? null;
      uniforms.uSkyTo.value = bakes.get(to)?.bake.texture ?? null;
      uniforms.uSkyMix.value = mix;
      uniforms.uSunDirection.value = next.sunDirection;
      uniforms.uSunColor.value = next.sunColor;
      uniforms.uSkyGlow.value = next.skyGlow;
      uniforms.uStars.value = next.stars;
    },
  };
}
