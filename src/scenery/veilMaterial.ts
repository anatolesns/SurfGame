import { DoubleSide, MeshBasicMaterial } from 'three';
import { COAST_PROJECTION, COAST_SPACE } from './coastProjection';
import type { CoastUniforms } from './coastUniforms';
import { patchShader } from './shaderPatch';

const VERTEX_HEADER = /* glsl */ `
// u, v: meters along the sheet, z: 1 for falling water, w: anchor on the coast.
attribute vec4 veil;
// x: alpha, y: tone, zw: offset toward the right and the top, facing the eye.
attribute vec4 look;
varying vec3 vVeil;
varying vec3 vLook;
${COAST_SPACE}
#include <common>`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
float jump = coastJump(veil.w);
vec3 sightline = vec3(position.x + jump, position.y, position.z) - cameraPosition;
float away = length(sightline);
sightline /= away;
transformed += normalize(vec3(-sightline.z, 0.0, sightline.x)) * look.z;
transformed.y += look.w;
vVeil = veil.xyz;
vLook = vec3(look.xy, pow(max(0.0, dot(sightline, sunDirection)), 5.0));
// Mist is only thick from afar.
vLook.x *= mix(mix(0.3, 1.0, smoothstep(500.0, 1500.0, away)), 1.0, veil.z);`;

const FRAGMENT_HEADER = /* glsl */ `
varying vec3 vVeil;
// x: alpha, y: tone, z: glow around the sun.
varying vec3 vLook;
uniform sampler2D detail;
uniform float time;
uniform vec3 cloudColor, streamColor, mistColor;
#include <common>`;

const FRAGMENT_COLOR = /* glsl */ `
#include <color_fragment>
float cover = saturate(vLook.x);
if (vVeil.z > 0.5) {
  float slow = texture2D(detail, vec2(vVeil.x / 26.0, vVeil.y / 210.0 - time * 0.1)).a;
  float fast = texture2D(detail, vec2(vVeil.x / 9.0 + 0.37, vVeil.y / 95.0 - time * 0.24)).a;
  float strands = smoothstep(0.3, 0.7, 0.45 * slow + 0.55 * fast);
  // The tone of falling water is its position across the ribbon, from -1 to 1.
  float body = 0.85 - 0.85 * vLook.y * vLook.y + 0.75 * strands;
  diffuseColor = vec4(
    streamColor * (0.62 + 0.55 * strands),
    cover * smoothstep(0.35, 1.25, body));
} else {
  float broad = texture2D(detail, vVeil.xy / vec2(1900.0, 620.0) - vec2(time * 0.0018, 0.0)).a;
  float fine = texture2D(detail, vVeil.xy / vec2(640.0, 240.0) - vec2(time * 0.0043, 0.3)).a;
  float body = 0.6 * broad + 0.4 * fine;
  vec3 lit = mix(mistColor * 0.72, cloudColor, saturate(vLook.y)) * max(1.0, vLook.y);
  diffuseColor = vec4(
    lit * (0.86 + 0.4 * body) + cloudColor * 0.9 * vLook.z,
    cover * smoothstep(0.62 - 0.5 * cover, 0.86 - 0.36 * cover, body));
}`;

// Soft sheets blended over the relief: mist, clouds and waterfalls.
export function createVeilMaterial(uniforms: CoastUniforms): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  patchShader(material, {
    name: 'coast-veil',
    uniforms,
    vertex: {
      common: VERTEX_HEADER,
      begin_vertex: VERTEX_BODY,
      project_vertex: COAST_PROJECTION,
    },
    fragment: {
      common: FRAGMENT_HEADER,
      color_fragment: FRAGMENT_COLOR,
    },
  });
  return material;
}
