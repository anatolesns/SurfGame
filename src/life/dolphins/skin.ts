import { DoubleSide, MeshStandardMaterial } from 'three';
import { type LifeUniforms } from '@src/life/uniforms';

// Per instance `flex`: x arch of the back (radians from beak to tail), y tail beat (radians).
const bend = /* glsl */ `
  attribute vec2 flex;

  // Bends the spine by integrating its direction from the middle of the body.
  void bendSpine(inout vec3 p, inout vec3 n) {
    vec2 axis = vec2(0.0);
    float turn = 0.0;
    for (int i = 0; i < 6; i++) {
      float x = p.x * (float(i) + 0.5) / 6.0;
      float tail = max(0.05 - x, 0.0) / 0.55;
      turn = flex.x * x + flex.y * tail * tail;
      axis += vec2(cos(turn), -sin(turn)) * p.x / 6.0;
    }
    float tail = max(0.05 - p.x, 0.0) / 0.55;
    turn = flex.x * p.x + flex.y * tail * tail;
    float c = cos(turn), s = sin(turn);
    p = vec3(axis + p.y * vec2(s, c), p.z);
    n = vec3(n.x * c + n.y * s, n.y * c - n.x * s, n.z);
  }
`;

// Wet skin: glossy, with a cold sheen on the back at night.
export function createDolphinMaterial(uniforms: LifeUniforms): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.3,
    side: DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${bend}\nvarying float vBack;`)
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 objectNormal = normal;
        vec3 bent = position;
        bendSpine(bent, objectNormal);
        vBack = normal.y;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = bent;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uBioluminescence;
        varying float vBack;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
        totalEmissiveRadiance += vec3(0.03, 0.42, 0.62) * uBioluminescence
          * (0.12 + rim) * smoothstep(-0.1, 0.8, vBack);`,
      );
  };
  return material;
}
