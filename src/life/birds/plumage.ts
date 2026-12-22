import { DoubleSide, MeshStandardMaterial } from 'three';
import { type LifeUniforms } from '@src/life/uniforms';

// Per instance `beat`: angle of the arm and of the hand above the horizon, sweep of the hand.
// `wing` holds the shoulder position and the side. The wrist is a soft joint.
const bend = /* glsl */ `
  attribute vec3 beat;
  attribute vec2 wing;

  void bendWing(inout vec3 p, inout vec3 n, float wrist) {
    if (wing.y == 0.0) return;
    float span = p.z * wing.y - wing.x;
    float past = span - wrist;
    float hand = 0.5 * (past + sqrt(past * past + wrist * wrist * 0.05));
    float arm = span - hand;
    float turn = mix(beat.x, beat.y, clamp(hand / max(span, 1e-4) * 1.6, 0.0, 1.0));
    float out1 = arm * cos(beat.x) + hand * cos(beat.y) * cos(beat.z);
    float up = arm * sin(beat.x) + hand * sin(beat.y);
    float c = cos(turn), s = sin(turn), across = n.z * wing.y;
    n = vec3(n.x, n.y * c + across * s, (across * c - n.y * s) * wing.y);
    p = vec3(p.x - hand * sin(beat.z), p.y * c + up, (wing.x + out1 - p.y * s) * wing.y);
  }
`;

// Feathers let some light through, but a bird in front of a bright sky reads as a silhouette.
export function createPlumageMaterial(uniforms: LifeUniforms, wrist: number): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    side: DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uWrist: { value: wrist } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${bend}\nuniform float uWrist;\nvarying float vThin;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 objectNormal = normal;
        vec3 bent = position;
        bendWing(bent, objectNormal, uWrist);
        // Half a pixel thicker: distant wings seen edge-on would break into dots.
        bent += objectNormal * 0.0005 * distance(cameraPosition, instanceMatrix[3].xyz);
        vThin = abs(wing.y);`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = bent;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDirection, uSunColor;
        varying float vThin;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 toSun = (viewMatrix * vec4(uSunDirection, 0.0)).xyz;
        float glare = pow(max(-dot(normalize(vViewPosition), toSun), 0.0), 6.0);
        outgoingLight *= 1.0 - 0.72 * glare;
        #include <opaque_fragment>`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 sun = (viewMatrix * vec4(uSunDirection, 0.0)).xyz;
        float through = max(-dot(normal, sun), 0.0) * 0.4 + 0.08;
        reflectedLight.directDiffuse += uSunColor * diffuseColor.rgb * through * vThin * RECIPROCAL_PI;`,
      );
  };
  return material;
}
