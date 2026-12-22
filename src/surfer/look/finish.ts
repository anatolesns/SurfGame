import { MeshStandardMaterial, type MeshStandardMaterialParameters } from 'three';

export interface FinishOptions extends MeshStandardMaterialParameters {
  // Strength of the glow along the outline when the sun is behind.
  rim: number;
  // Light bleeding through thin skin or fabric around the shadow line.
  glow?: number;
  // Brightest value it may send back: small shapes brighter than that would sparkle.
  peak?: number;
}

// Standard material plus a sun-tinted rim, so that the outline stays readable against the light.
// Geometry must have a `finish` attribute: x scales the roughness, y tells how much of the sky the
// point can see, which masks the rim and the reflections.
export function createFinish(options: FinishOptions): MeshStandardMaterial {
  const { rim, glow = 0, peak = 40, ...parameters } = options;
  const material = new MeshStandardMaterial(parameters);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimStrength = { value: rim };
    shader.uniforms.glowStrength = { value: glow };
    shader.uniforms.peak = { value: peak };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;')
      // Bones turned against each other can cancel a normal out, and so can interpolation below.
      .replace(
        '#include <normal_vertex>',
        `if ( dot( transformedNormal, transformedNormal ) < 1e-8 ) transformedNormal = vec3( 0.0, 0.0, 1.0 );
        #include <normal_vertex>`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vFinish;\nuniform float rimStrength;\nuniform float glowStrength;\nuniform float peak;',
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        if ( dot( vNormal, vNormal ) < 1e-6 ) {
          normal = vec3( 0.0, 0.0, 1.0 );
          nonPerturbedNormal = normal;
        }`,
      )
      // Antialiasing extrapolates colors past the edge of thin triangles, down to negative values.
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb = max( diffuseColor.rgb, vec3( 0.0 ) );',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * vFinish.x, 0.04, 1.0);',
      )
      .replace(
        '#include <aomap_fragment>',
        // Undersides look at the body and at the water, not at the bright horizon.
        `#include <aomap_fragment>
        reflectedLight.indirectSpecular *= saturate( vFinish.y ) * ( 0.2 + 0.8 * smoothstep( -0.55, 0.15, dot( normal, viewMatrix[ 1 ].xyz ) ) );`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#if NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0
          #if NUM_SUN_LIGHTS > 0
            vec3 sunWay = sunLights[ 0 ].direction;
            vec3 sunTint = sunLights[ 0 ].color;
          #else
            vec3 sunWay = directionalLights[ 0 ].direction;
            vec3 sunTint = directionalLights[ 0 ].color;
          #endif
          float power = max( max( sunTint.r, sunTint.g ), max( sunTint.b, 0.001 ) );
          // The moon is ten times weaker than the sun, its rim must not be.
          vec3 rimTint = sunTint / power * ( 1.7 + 0.5 * power );
          float facing = dot( normal, sunWay );
          float edge = smoothstep( 0.42, 1.0, 1.0 - saturate( dot( normal, geometryViewDir ) ) );
          float lit = smoothstep( -0.45, 0.55, facing );
          float against = 1.0 - 0.7 * smoothstep( -0.9, 0.2, dot( geometryViewDir, sunWay ) );
          vec3 bounced = mix( diffuseColor.rgb, vec3( 1.0 ), 0.12 );
          outgoingLight += rimTint * bounced * ( rimStrength * saturate( vFinish.y ) * lit * against * edge );
          float dusk = smoothstep( -0.5, 0.05, facing ) * ( 1.0 - smoothstep( 0.0, 0.55, facing ) );
          outgoingLight += sunTint * diffuseColor.rgb * vec3( 1.0, 0.42, 0.26 ) * ( glowStrength * dusk );
          // On moonlit nights the disturbed water shines and lights everything from below.
          float night = 1.0 - smoothstep( 0.9, 1.8, power );
          float under = 0.5 - 0.5 * dot( normal, viewMatrix[ 1 ].xyz );
          vec3 pale = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.4 ) ) ), 0.65 );
          outgoingLight += pale * vec3( 0.13, 0.25, 0.52 ) * ( night * under * saturate( vFinish.y ) );
        #endif
        outgoingLight *= min( 1.0, peak / max( max( outgoingLight.r, outgoingLight.g ), max( outgoingLight.b, 0.001 ) ) );
        #include <opaque_fragment>`,
      );
  };
  return material;
}
