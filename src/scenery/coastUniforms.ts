import { Color, type DataTexture, type IUniform, Vector3 } from 'three';
import { modulo, saturate, smoothstep } from '@src/core/math';
import { COAST_PERIOD } from './coast';
import type { SceneryFrame } from './types';

// Sun azimuths for which the shadows of the relief are baked, from +X toward +Z.
export const BAKED_AZIMUTHS: readonly [number, number] = [0.36, 1.08];

export interface CoastUniforms extends Record<string, IUniform> {
  time: { value: number };
  // Position of the ride along the coast, less than one period.
  coastTravel: { value: number };
  sunDirection: { value: Vector3 };
  sunColor: { value: Color };
  // Tangent of the elevation of the sun, and its position between the two baked azimuths.
  sunTangent: { value: number };
  sunTurn: { value: number };
  // Light scattered by the air between the relief and the eye.
  airColor: { value: Color };
  // Hue taken by the shaded slopes (luminance 1), and how far they take it.
  shadeTint: { value: Color };
  shadeAmount: { value: number };
  mistColor: { value: Color };
  cloudColor: { value: Color };
  streamColor: { value: Color };
  // 0 by day, 1 when windows and lanterns are lit.
  night: { value: number };
  detail: { value: DataTexture };
}

export function createCoastUniforms(detail: DataTexture): CoastUniforms {
  return {
    time: { value: 0 },
    coastTravel: { value: 0 },
    sunDirection: { value: new Vector3(1, 0, 0) },
    sunColor: { value: new Color() },
    sunTangent: { value: 1 },
    sunTurn: { value: 0 },
    airColor: { value: new Color() },
    shadeTint: { value: new Color() },
    shadeAmount: { value: 0 },
    mistColor: { value: new Color() },
    cloudColor: { value: new Color() },
    streamColor: { value: new Color() },
    night: { value: 0 },
    detail: { value: detail },
  };
}

const scratch = new Color();

export function updateCoastUniforms(
  uniforms: CoastUniforms,
  { time, travel, ambience }: SceneryFrame,
): void {
  const { x, y, z } = ambience.sunDirection;
  const tangent = y / Math.max(1e-3, Math.hypot(x, z));
  uniforms.time.value = time;
  uniforms.coastTravel.value = modulo(travel, COAST_PERIOD);
  uniforms.sunDirection.value.copy(ambience.sunDirection);
  uniforms.sunColor.value.copy(ambience.sunColor);
  uniforms.sunTangent.value = tangent;
  uniforms.sunTurn.value = saturate(
    (Math.atan2(z, x) - BAKED_AZIMUTHS[0]) / (BAKED_AZIMUTHS[1] - BAKED_AZIMUTHS[0]),
  );
  const { r, g, b } = ambience.ambientSky;
  // Violet in the shade of a low sun, against the warm haze.
  uniforms.airColor.value
    .setRGB(r * 0.6, g * 0.68, b * 1.7)
    .multiplyScalar(0.1 - 0.065 * saturate(tangent));
  uniforms.shadeTint.value
    .copy(ambience.ambientSky)
    .multiplyScalar(1 / Math.max(1e-3, 0.3 * r + 0.55 * g + 0.15 * b));
  uniforms.shadeAmount.value = 0.95 - 0.7 * saturate(tangent);
  uniforms.mistColor.value.copy(ambience.haze).lerp(ambience.ambientSky, 0.35).multiplyScalar(1.05);
  uniforms.cloudColor.value
    .copy(uniforms.mistColor.value)
    .multiplyScalar(0.7)
    .add(scratch.copy(ambience.sunColor).multiplyScalar(0.06 + 0.1 * saturate(tangent)))
    .add(scratch.copy(ambience.ambientSky).multiplyScalar(0.15));
  uniforms.streamColor.value
    .copy(ambience.ambientSky)
    .multiplyScalar(0.85)
    .add(scratch.copy(ambience.sunColor).multiplyScalar(0.05 + 0.16 * saturate(tangent)));
  // Lamps are lit when the first stars come out.
  uniforms.night.value = smoothstep(0.12, 0.7, ambience.stars);
}
