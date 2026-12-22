import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import type { Vector3 } from 'three';
import { COAST_SPACE } from './coastProjection';
import type { CoastUniforms } from './coastUniforms';
import { patchShader } from './shaderPatch';

export interface Light {
  x: number;
  y: number;
  z: number;
  // Radius of the halo, in meters.
  size: number;
  // Abscissa of the object that carries it.
  anchor: number;
}

const VERTEX_HEADER = /* glsl */ `
attribute vec2 corner;
// x: radius, y: 0 halo, 1 reflection, 2 lighthouse beam, z: phase, w: anchor.
attribute vec4 lamp;
varying vec2 vCorner;
varying vec2 vLamp;
uniform float time;
${COAST_SPACE}
#include <common>`;

const VERTEX_BODY = /* glsl */ `
vCorner = corner;
vec3 source = coastBay(position + vec3(coastJump(lamp.w), 0.0, 0.0));
vec3 toEye = cameraPosition - source;
float away = length(toEye);
vec3 transformed = source;
float power = exp(-away / 2600.0);
float turn = time * 0.55;
vec3 beam = vec3(cos(turn), 0.0, sin(turn)) * lamp.z;
if (lamp.y < 0.5) {
  // Halo: faces the eye and never gets thinner than two pixels.
  float radius = max(lamp.x, away * 0.0026);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toEye));
  transformed += (right * corner.x + vec3(0.0, corner.y, 0.0)) * radius + toEye / away * 6.0;
  power *= 0.8 + 0.2 * sin(time * (2.0 + lamp.z) + lamp.z * 40.0);
  if (lamp.z < 0.0) power *= 0.35 + 5.0 * pow(abs(dot(vec3(cos(turn), 0.0, sin(turn)), normalize(vec3(toEye.x, 0.0, toEye.z)))), 40.0);
} else if (lamp.y < 1.5) {
  // Reflection: streak on the water, from the foot of the light toward the eye.
  float k = 0.5 + 0.5 * corner.y;
  vec2 onWater = mix(source.xz, cameraPosition.xz, 0.04 + 0.62 * k);
  vec2 aside = normalize(vec2(-toEye.z, toEye.x));
  transformed = vec3(onWater.x, 0.42, onWater.y);
  transformed.xz += aside * corner.x * lamp.x * mix(0.55, 0.3, k);
  power *= 0.75 + 0.25 * sin(time * 2.3 + lamp.z * 30.0);
} else {
  // Beam: two opposite blades turning around the lamp, seen from the side.
  float k = 0.5 + 0.5 * corner.y;
  vec3 aside = normalize(cross(beam, toEye));
  transformed += beam * k * 300.0 + aside * corner.x * mix(2.0, 46.0, k);
}
vLamp = vec2(lamp.y, power);`;

const FRAGMENT_HEADER = /* glsl */ `
varying vec2 vCorner;
varying vec2 vLamp;
uniform float night;
#include <common>`;

const FRAGMENT_COLOR = /* glsl */ `
#include <color_fragment>
// Multisampling reads the corners slightly outside of the quad.
vec2 at = clamp(vCorner, -1.0, 1.0);
float along = 0.5 + 0.5 * at.y;
float side = 1.0 - at.x * at.x;
float shape;
if (vLamp.x < 0.5) {
  float edge = saturate(1.0 - length(at));
  shape = edge * edge * (0.3 + 1.4 * edge * edge);
} else if (vLamp.x < 1.5) {
  shape = 0.75 * side * side * pow(1.0 - along, 1.7) * smoothstep(0.0, 0.05, along);
} else {
  shape = 0.05 * side * side * side * pow(1.0 - along, 1.5) * smoothstep(0.0, 0.06, along);
}
vec3 glow = vLamp.x < 1.5 ? vec3(1.0, 0.46, 0.13) : vec3(1.0, 0.8, 0.56);
diffuseColor = vec4(glow * 1.5 * shape * vLamp.y * night, 1.0);`;

// Halos of the lamps, their reflections on the lagoon and the beam of the lighthouse.
export function createNightLights(
  lights: readonly Light[],
  lighthouse: Vector3,
  uniforms: CoastUniforms,
): Mesh {
  const positions: number[] = [];
  const corners: number[] = [];
  const lamps: number[] = [];
  const indices: number[] = [];
  const quad = (
    x: number,
    y: number,
    z: number,
    lamp: readonly [number, number, number, number],
  ) => {
    const first = positions.length / 3;
    for (const [cx, cy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(x, y, z);
      corners.push(cx, cy);
      lamps.push(...lamp);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  lights.forEach(({ x, y, z, size, anchor }, i) => {
    const phase = (i * 0.618) % 1;
    quad(x, y, z, [size, 0, phase, anchor]);
    quad(x, y, z, [size, 1, phase, anchor]);
  });
  const { x, y, z } = lighthouse;
  quad(x, y, z, [9, 0, -1, x]);
  quad(x, y, z, [9, 1, 0.3, x]);
  quad(x, y, z, [1, 2, 1, x]);
  quad(x, y, z, [1, 2, -1, x]);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('corner', new BufferAttribute(new Float32Array(corners), 2));
  geometry.setAttribute('lamp', new BufferAttribute(new Float32Array(lamps), 4));
  geometry.setIndex(indices);

  const material = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: AdditiveBlending,
  });
  patchShader(material, {
    name: 'coast-lights',
    uniforms,
    vertex: {
      common: VERTEX_HEADER,
      begin_vertex: VERTEX_BODY,
    },
    fragment: {
      common: FRAGMENT_HEADER,
      color_fragment: FRAGMENT_COLOR,
    },
  });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 1;
  return mesh;
}
