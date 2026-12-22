import { type Color, type IUniform, type Vector3 } from 'three';

// Shared by everything made of droplets.
export interface SprayLight {
  [name: string]: IUniform;
  uSunDirection: IUniform<Vector3>;
  uSunColor: IUniform<Color>;
  uAmbientSky: IUniform<Color>;
  uFoamColor: IUniform<Color>;
  uBioluminescence: IUniform<number>;
}

// Droplets scatter light forward: thin spray glows against the sun, dense spray shades itself.
export const sprayLightGlsl = /* glsl */ `
  uniform vec3 uSunDirection, uSunColor, uAmbientSky, uFoamColor;
  uniform float uBioluminescence;
  vec3 sprayLight(vec3 toEye, float thinness) {
    float toward = max(dot(-normalize(toEye), uSunDirection), 0.0);
    float glow = pow(toward, 6.0) * thinness;
    return uAmbientSky * 0.8 + uSunColor * (0.13 + 0.32 * glow)
      + vec3(0.012, 0.42, 0.62) * uBioluminescence * 0.6;
  }
`;
