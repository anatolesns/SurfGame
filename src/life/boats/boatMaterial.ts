import { DoubleSide, type IUniform, MeshStandardMaterial, Vector3 } from 'three';
import { PARTS } from '@src/life/boats/kit';
import { type LifeUniforms } from '@src/life/uniforms';

// People raise their arms, look at the player and hop; cloth flutters.
const animate = /* glsl */ `
  attribute vec4 surface, joint, person;
  uniform float uLifeTime, uCheer;
  uniform vec3 uPlayer;
  varying vec4 vSurface;

  vec3 turnAround(vec3 v, vec3 axis, float angle) {
    float c = cos(angle), s = sin(angle);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
  }

  void animatePart(inout vec3 p, inout vec3 n) {
    float kind = person.x, side = person.y, phase = person.z * 6.283;
    if (kind == ${PARTS.still}.0) return;
    if (kind == ${PARTS.cloth}.0) {
      float wave = uLifeTime * 6.5 + p.x * 3.1 + p.y * 2.3;
      p.z += sin(wave) * 0.13 * person.w;
      n = normalize(n + vec3(cos(wave), 0.0, 0.0) * 0.35 * person.w * sign(n.z));
      return;
    }
    vec3 forward = vec3(cos(joint.w), 0.0, -sin(joint.w));
    vec3 right = vec3(sin(joint.w), 0.0, cos(joint.w));
    float cheer = uCheer * person.w;
    vec3 q = p - joint.xyz;
    if (kind == ${PARTS.arm}.0 || kind == ${PARTS.forearm}.0) {
      if (kind == ${PARTS.forearm}.0) {
        vec3 elbow = right * side * 0.05 - vec3(0.0, 0.27, 0.0);
        float fold = -side * uCheer * (0.42 * sin(uLifeTime * 8.5 + phase + 0.9) + 0.12);
        q = elbow + turnAround(q - elbow, forward, fold);
        n = turnAround(n, forward, fold);
      }
      float raise = -side * uCheer * (2.45 + 0.3 * sin(uLifeTime * 8.5 + phase));
      q = turnAround(q, forward, raise);
      n = turnAround(n, forward, raise);
    } else if (kind >= ${PARTS.head}.0) {
      vec3 toPlayer = uPlayer - (modelMatrix * vec4(joint.xyz, 1.0)).xyz;
      toPlayer.y = 0.0;
      float distance = length(toPlayer);
      toPlayer = toPlayer * mat3(modelMatrix);
      float bearing = atan(dot(toPlayer, right), dot(toPlayer, forward));
      float reach = kind == ${PARTS.head}.0 ? 1.2 : 3.2;
      float turn = clamp(bearing, -reach, reach) * smoothstep(120.0, 70.0, distance);
      // A head gives up on what is right behind.
      if (kind == ${PARTS.head}.0) turn *= smoothstep(3.1, 2.4, abs(bearing));
      q = turnAround(q, vec3(0.0, 1.0, 0.0), -turn);
      n = turnAround(n, vec3(0.0, 1.0, 0.0), -turn);
    }
    p = joint.xyz + q;
    p.y += cheer * 0.11 * abs(sin(uLifeTime * 4.25 + phase));
  }
`;

export interface BoatUniforms extends Record<string, IUniform> {
  // 0 idle, 1 everyone waving.
  uCheer: IUniform<number>;
}

export function createBoatMaterial(shared: LifeUniforms, own: BoatUniforms): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own, {
      uPlayer: { value: new Vector3(0, 1, -2) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${animate}`)
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 objectNormal = normal;
        vec3 moved = position;
        animatePart(moved, objectNormal);
        vSurface = surface;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = moved;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDirection, uSunColor, uLantern;
        varying vec4 vSurface;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.z;')
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance += uLantern * (diffuseColor.rgb * vSurface.x + vSurface.y * 3.0);`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 sun = (viewMatrix * vec4(uSunDirection, 0.0)).xyz;
        reflectedLight.directDiffuse += uSunColor * diffuseColor.rgb * RECIPROCAL_PI
          * vSurface.w * (max(-dot(normal, sun), 0.0) + 0.08);`,
      );
  };
  return material;
}
