import { MeshLambertMaterial } from 'three';
import { COAST_PROJECTION, COAST_SPACE } from './coastProjection';
import type { CoastUniforms } from './coastUniforms';
import { patchShader } from './shaderPatch';

const VERTEX_HEADER = /* glsl */ `
attribute vec4 bake;
varying vec3 vLand;
varying vec3 vLandNormal;
varying vec4 vBake;
${COAST_SPACE}
#include <common>`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vLand = position;
vLandNormal = normal;
vBake = bake;
float jump = 0.0;`;

const FRAGMENT_HEADER = /* glsl */ `
varying vec3 vLand;
varying vec3 vLandNormal;
varying vec4 vBake;
uniform sampler2D detail;
uniform float time, sunTangent, sunTurn, night, shadeAmount;
uniform vec3 sunDirection, sunColor, airColor, shadeTint, mistColor;
#include <common>`;

// Large drifts of color unroll along (x, y - z), since the slopes face the sea. Streaks run down the
// cliffs, along x or z depending on where they face. Trees are seen from above.
const FRAGMENT_COLOR = /* glsl */ `
#include <color_fragment>
diffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 1.0);
vec3 land = normalize(vLandNormal);
vec2 front = vec2(vLand.x, vLand.y - vLand.z);
vec4 grain = texture2D(detail, vLand.xz / 78.0);
float drift = texture2D(detail, front.yx / 640.0).a - 0.5;
float streak = mix(
  texture2D(detail, vec2(vLand.x / 70.0, vLand.y / 420.0)).a,
  texture2D(detail, vec2(vLand.z / 70.0, vLand.y / 420.0)).a,
  smoothstep(0.5, 0.8, abs(land.x))) - 0.5;
float inland = smoothstep(3.5, 7.0, vLand.y);
float rock = (1.0 - smoothstep(0.36, 0.52, land.y + 0.5 * streak + 0.35 * drift)) * inland;
vec3 stone = mix(vec3(0.085, 0.062, 0.05), vec3(0.23, 0.15, 0.1), saturate(0.5 + 1.3 * streak));
// Bare rock and sand are redder than green: no canopy there.
float leafy = smoothstep(-0.01, 0.05, diffuseColor.g - diffuseColor.r);
// Trees on the gentle slopes, grass combed by the rain on the steep ones.
float wooded = smoothstep(0.42, 0.7, land.y + 0.8 * (texture2D(detail, front / 310.0).a - 0.5));
float canopy = inland * (1.0 - rock) * leafy * wooded;
diffuseColor.rgb *= 1.0 + 0.9 * streak * inland * (1.0 - canopy);
diffuseColor.rgb *= mix(1.0, 0.5 + 0.78 * grain.b, canopy) * (1.0 + 0.7 * drift);
diffuseColor.rgb = mix(diffuseColor.rgb, stone, 0.8 * rock);
float gray = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
diffuseColor.rgb = mix(diffuseColor.rgb, gray * vec3(0.7, 0.95, 1.2), 0.65 * night);`;

const FRAGMENT_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{
  vec2 slope = (grain.rg - 0.5) * 1.4 * canopy;
  vec3 bumped = normalize(land - vec3(slope.x, 0.0, slope.y));
  normal = normalize((viewMatrix * vec4(bumped, 0.0)).xyz);
}`;

const FRAGMENT_LIGHT = /* glsl */ `
#include <lights_fragment_end>
{
  float horizon = mix(vBake.x, vBake.y, sunTurn);
  float soft = 0.05 + 0.12 * sunTangent;
  float lit = smoothstep(horizon - soft, horizon + soft, sunTangent);
  // Facets thinner than a pixel would sparkle along the crests. The beach always lies edge-on.
  float metersPerPixel = max(length(dFdx(vLand)), length(dFdy(vLand)));
  lit *= 1.0 - inland * smoothstep(6.0, 19.0, metersPerPixel);
  // A low sun turns the green slopes to gold.
  vec3 gilded = mix(diffuseColor.rgb, gray * vec3(1.35, 0.98, 0.6), 0.65 * shadeAmount);
  reflectedLight.directDiffuse *=
    lit * (1.0 + 0.7 * shadeAmount) * gilded / max(diffuseColor.rgb, vec3(0.004));
  // Shaded slopes take the hue of the sky overhead rather than that of the low sun.
  vec3 ambient = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.004));
  float level = dot(ambient, vec3(0.3, 0.55, 0.15));
  ambient = mix(ambient, level * shadeTint, shadeAmount);
  // Green and the pink haze would cancel out into gray: the shade turns to violet first.
  vec3 dusk = mix(diffuseColor.rgb, gray * vec3(0.55, 0.7, 1.7), 0.5 * shadeAmount);
  reflectedLight.indirectDiffuse = ambient * dusk * vBake.z * (1.0 - 0.45 * shadeAmount);
  // Foliage lit from behind draws a bright line along the crests.
  vec3 toEye = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz);
  float grazing = pow(1.0 - saturate(dot(land, toEye)), 3.0);
  float facing = pow(saturate(0.5 - 0.5 * dot(toEye, sunDirection)), 3.0);
  reflectedLight.directDiffuse +=
    diffuseColor.rgb * sunColor * (lit * grazing * facing * mix(0.15, 0.8, inland));
  reflectedLight.indirectDiffuse += airColor * (1.0 - 0.5 * lit);
}`;

const FRAGMENT_MIST = /* glsl */ `
{
  float wisps = texture2D(detail, vec2(vLand.x / 2600.0 - time * 0.0016, vLand.y / 1300.0)).a;
  float mist = vBake.w * smoothstep(0.2, 0.7, wisps);
  outgoingLight = mix(outgoingLight, mistColor, mist);
}
#include <opaque_fragment>`;

export function createTerrainMaterial(uniforms: CoastUniforms): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  patchShader(material, {
    name: 'coast-terrain',
    uniforms,
    vertex: {
      common: VERTEX_HEADER,
      begin_vertex: VERTEX_BODY,
      project_vertex: COAST_PROJECTION,
    },
    fragment: {
      common: FRAGMENT_HEADER,
      color_fragment: FRAGMENT_COLOR,
      normal_fragment_maps: FRAGMENT_NORMAL,
      lights_fragment_end: FRAGMENT_LIGHT,
      opaque_fragment: FRAGMENT_MIST,
    },
  });
  return material;
}
