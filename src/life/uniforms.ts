import { Color, type IUniform, Vector3 } from 'three';
import { type LifeFrame } from '@src/life/frame';

// Shared by every material of this folder, and written once per frame.
export interface LifeUniforms extends Record<string, IUniform> {
  // Not `uTime`: the game plugs the uniforms of the sky, and its clock, into our materials.
  uLifeTime: IUniform<number>;
  uTravel: IUniform<number>;
  uSunDirection: IUniform<Vector3>;
  uSunColor: IUniform<Color>;
  uAmbientSky: IUniform<Color>;
  uAmbientGround: IUniform<Color>;
  uFoam: IUniform<Color>;
  uBioluminescence: IUniform<number>;
  uHazeDensity: IUniform<number>;
  // Light of the boat lanterns, black in daylight.
  uLantern: IUniform<Color>;
}

export function createLifeUniforms(): LifeUniforms {
  return {
    uLifeTime: { value: 0 },
    uTravel: { value: 0 },
    uSunDirection: { value: new Vector3(0, 1, 0) },
    uSunColor: { value: new Color() },
    uAmbientSky: { value: new Color() },
    uAmbientGround: { value: new Color() },
    uFoam: { value: new Color() },
    uBioluminescence: { value: 0 },
    uHazeDensity: { value: 0 },
    uLantern: { value: new Color() },
  };
}

export function updateLifeUniforms(uniforms: LifeUniforms, frame: LifeFrame): void {
  const { ambience } = frame;
  uniforms.uLifeTime.value = frame.time;
  uniforms.uTravel.value = frame.travel;
  uniforms.uSunDirection.value.copy(ambience.sunDirection);
  uniforms.uSunColor.value.copy(ambience.sunColor);
  uniforms.uAmbientSky.value.copy(ambience.ambientSky);
  uniforms.uAmbientGround.value.copy(ambience.ambientGround);
  uniforms.uFoam.value.copy(ambience.foam);
  uniforms.uBioluminescence.value = ambience.bioluminescence;
  uniforms.uHazeDensity.value = ambience.hazeDensity;
  const flicker = 1 + 0.06 * Math.sin(frame.time * 9.1) + 0.05 * Math.sin(frame.time * 23.7);
  uniforms.uLantern.value.setRGB(3.4, 1.5, 0.48).multiplyScalar(ambience.stars * flicker);
}
