import { DoubleSide, MeshLambertMaterial } from 'three';
import { COAST_PROJECTION, COAST_SPACE } from './coastProjection';
import type { CoastUniforms } from './coastUniforms';
import { FULL_FLORA } from './flora';
import { patchShader } from './shaderPatch';

const VERTEX_HEADER = /* glsl */ `
// x: wind, y: light at night, z: light crossing the leaves, w: leaf clusters, or rock below 0.
attribute vec4 traits;
// xy: baked horizon of the relief toward the two reference azimuths, 0 in the open.
// z: rank of a plant, the higher the sooner it shrinks with distance.
attribute vec3 horizon;
attribute float anchor;
uniform float time;
${COAST_SPACE}
varying vec4 vTraits;
varying vec2 vHorizon;
varying vec3 vPlace;
#include <common>`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vTraits = traits;
vHorizon = horizon.xy;
vec3 foot = vec3(0.0);
#ifdef USE_INSTANCING
  foot = instanceMatrix[3].xyz;
  vPlace = (instanceMatrix * vec4(position, 1.0)).xyz;
#else
  vPlace = position;
#endif
if (traits.x > 0.0) {
  float gust = 0.6 + 0.4 * sin(time * 0.37 + foot.x * 0.011);
  float phase = foot.x * 0.13 + foot.z * 0.21;
  float bend = gust * (0.55 + 0.45 * sin(time * 1.25 + phase));
  transformed.x += traits.x * traits.x * bend * 0.9;
  transformed.z += traits.x * traits.x * gust * 0.5 * sin(time * 0.9 + phase * 1.7);
  transformed.y += max(traits.x - 0.42, 0.0) * gust * 0.55 * sin(time * 2.7 + phase + position.x * 1.1 + position.z * 1.7);
}
#ifdef USE_INSTANCING
  float jump = coastJump(foot.x);
  float away = max(${FULL_FLORA.toFixed(1)}, abs(foot.x + jump - cameraPosition.x));
  transformed *= saturate(12.0 * (pow(${FULL_FLORA.toFixed(1)} / away, 2.0) - horizon.z));
#else
  float jump = coastJump(anchor);
#endif`;

const FRAGMENT_HEADER = /* glsl */ `
varying vec4 vTraits;
varying vec2 vHorizon;
varying vec3 vPlace;
uniform sampler2D detail;
uniform float time, sunTangent, sunTurn, night, shadeAmount;
uniform vec3 sunDirection, sunColor, airColor, shadeTint;
#include <common>`;

// Tiny triangles seen through multisampling extrapolate their attributes: hence the clamps.
const FRAGMENT_COLOR = /* glsl */ `
#include <color_fragment>
diffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 1.0);
vec4 traitsHere = clamp(vTraits, 0.0, 1.0);
vec4 leaves = texture2D(detail, (vPlace.xy + vPlace.zz * vec2(0.7, 0.4)) / 34.0);
diffuseColor.rgb *= mix(1.0, 0.5 + 0.95 * leaves.b, traitsHere.w);
if (vTraits.w < 0.0) {
  float cracks = texture2D(detail, vec2(vPlace.x + vPlace.z, vPlace.y * 0.3) / 26.0).a;
  diffuseColor.rgb *= mix(1.0, 0.45 + 1.1 * cracks, saturate(-vTraits.w));
}
float gray = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
diffuseColor.rgb = mix(diffuseColor.rgb, gray * vec3(0.7, 0.95, 1.2), 0.6 * night);`;

const FRAGMENT_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
normal = normalize(
  normal - (viewMatrix * vec4((leaves.rg - 0.5) * 1.6 * traitsHere.w, 0.0, 0.0)).xyz);`;

const FRAGMENT_LIGHT = /* glsl */ `
#include <lights_fragment_end>
{
  float edge = mix(vHorizon.x, vHorizon.y, sunTurn);
  float lit = smoothstep(edge - 0.06, edge + 0.06, sunTangent);
  vec3 toSun = normalize((viewMatrix * vec4(sunDirection, 0.0)).xyz);
  float through = saturate(0.25 - dot(normal, toSun)) * traitsHere.z;
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.42, 0.4, 0.16) * sunColor * through;
  // A low sun gilds what it touches and leaves the rest in a violet shade, like on the relief.
  vec3 gilded = mix(diffuseColor.rgb, gray * vec3(1.35, 0.98, 0.6), 0.45 * shadeAmount);
  vec3 dusk = mix(diffuseColor.rgb, gray * vec3(0.55, 0.7, 1.7), 0.25 * shadeAmount);
  reflectedLight.directDiffuse *= lit * gilded / max(diffuseColor.rgb, vec3(0.004));
  vec3 ambient = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.004));
  ambient = mix(ambient, dot(ambient, vec3(0.3, 0.55, 0.15)) * shadeTint, 0.6 * shadeAmount);
  // Rocks are as dark as the cliffs behind them.
  float bare = saturate(-vTraits.w);
  reflectedLight.indirectDiffuse =
    ambient * dusk * (1.0 - 0.4 * bare * shadeAmount) + airColor * 0.5;
  totalEmissiveRadiance += vec3(4.2, 1.9, 0.62) * traitsHere.y * night;
}`;

// Vegetation, sand, rocks and buildings: vertex colors, wind, translucent leaves, night windows.
export function createCoastMaterial(uniforms: CoastUniforms): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  patchShader(material, {
    name: 'coast',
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
    },
  });
  return material;
}
