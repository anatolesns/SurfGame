import { CREST } from '@src/wave/crest';
import { PROFILE } from '@src/wave/profile';

// GPU twin of sampleProfile and sampleCrest. Interpolates by hand: linear filtering of float
// textures is not available everywhere.
export const waveGlsl = /* glsl */ `
  uniform highp sampler2D uProfile;
  uniform highp sampler2D uCrest;

  // phase, height, shift along Z, height of the crest line
  vec4 crestAt(float u) {
    float x = clamp((u - float(${CREST.min})) / float(${CREST.max - CREST.min}), 0.0, 1.0)
      * float(${CREST.samples - 1});
    int i = min(int(x), ${CREST.samples - 2});
    return mix(texelFetch(uCrest, ivec2(i, 0), 0), texelFetch(uCrest, ivec2(i + 1, 0), 0), x - float(i));
  }

  // z, y, thickness, coordinate along the skin, all in wave heights
  vec4 profileAt(float phase, float skin) {
    ivec2 last = textureSize(uProfile, 0) - 2;
    vec2 at = max(vec2(skin * float(${PROFILE.columnsPerSpan}), phase * float(${PROFILE.rowsPerPhase})), 0.0);
    ivec2 i = min(ivec2(at), last);
    vec2 k = min(at - vec2(i), 1.0);
    vec4 top = mix(texelFetch(uProfile, i, 0), texelFetch(uProfile, i + ivec2(1, 0), 0), k.x);
    vec4 bottom = mix(texelFetch(uProfile, i + ivec2(0, 1), 0), texelFetch(uProfile, i + ivec2(1, 1), 0), k.x);
    return mix(top, bottom, k.y);
  }

  vec3 wavePoint(float u, float skin) {
    vec4 crest = crestAt(u);
    vec4 section = profileAt(crest.x, skin);
    return vec3(u, section.y * crest.y, section.x * crest.y + crest.z);
  }
`;
