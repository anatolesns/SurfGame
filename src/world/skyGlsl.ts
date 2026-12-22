// Reads the baked skies. The map covers the upper hemisphere, with more resolution ahead (+X)
// and near the horizon. Must match skyDirection in skyBake.ts.
export const skyGlsl = /* glsl */ `
  uniform sampler2D uSkyFrom, uSkyTo;
  uniform float uSkyMix;

  vec2 skyUv(vec3 d) {
    float s = atan(d.z, d.x) / 3.14159265;
    float e = clamp(asin(clamp(d.y, 0.0, 1.0)) / 1.5707963, 0.0, 1.0);
    return vec2(0.5 + 0.5 * s * (1.3 - 0.3 * s * s), e * (2.0 - e));
  }

  // rgb: radiance, a: how much of the sun and stars the clouds let through.
  vec4 skyMap(vec3 d, float lod) {
    vec2 uv = skyUv(d);
    return mix(textureLod(uSkyFrom, uv, lod), textureLod(uSkyTo, uv, lod), uSkyMix);
  }

  vec3 skyColor(vec3 d, float lod) {
    return skyMap(d, lod).rgb;
  }
`;
