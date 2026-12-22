// URL parameters, on top of those of the stage: travel=meters, fog=sky|stage
import { ShaderChunk } from 'three';
import { createStage } from './stage';
import { createIsland } from '@src/scenery/island';
import { type Ambience } from '@src/world/ambience';

declare global {
  interface Window {
    __travel?: (meters: number) => void;
    __stats?: () => { calls: number; triangles: number; build: number };
  }
}

const params = new URLSearchParams(location.search);
const stage = createStage();
if (params.get('fog') !== 'stage') installFog(stage.ambience);

// Stand-in for the fog of the game: it blends toward the color of the sky right behind, and before
// the tone mapping.
function installFog({ sunDirection, skyHorizon, skyZenith, skyGlow }: Ambience): void {
  const glsl = (name: string, values: number[]) =>
    `const vec3 ${name} = vec3(${values.map((value) => value.toFixed(5)).join(', ')});`;
  ShaderChunk.fog_pars_vertex = 'varying vec3 vFogRay;';
  ShaderChunk.fog_vertex = 'vFogRay = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;';
  ShaderChunk.fog_pars_fragment = `
    varying vec3 vFogRay;
    uniform float fogDensity;
    ${glsl('fogSun', sunDirection.toArray())}
    ${glsl('fogHorizon', skyHorizon.toArray())}
    ${glsl('fogZenith', skyZenith.toArray())}
    ${glsl('fogGlow', skyGlow.toArray())}`;
  ShaderChunk.fog_fragment = '';
  ShaderChunk.tonemapping_fragment = `
    #ifdef USE_FOG
      vec3 fogRay = normalize(vFogRay);
      float towardSun = max(dot(fogRay, fogSun), 0.0);
      vec3 fogSky = mix(fogHorizon, fogZenith, pow(max(fogRay.y, 0.0), 0.45))
        + fogGlow * (0.55 * pow(towardSun, 8.0) + 0.6 * pow(towardSun, 90.0));
      float fogDepth = fogDensity * length(vFogRay);
      gl_FragColor.rgb = mix(fogSky, gl_FragColor.rgb, exp(-fogDepth * fogDepth));
    #endif
    ${ShaderChunk.tonemapping_fragment}`;
}

const start = performance.now();
const island = createIsland();
const build = performance.now() - start;
stage.scene.add(island.group);

let travel = Number(params.get('travel') ?? 0);
stage.onFrame((time, dt) =>
  island.update({
    time,
    dt,
    travel,
    ambience: stage.ambience,
    cameraPosition: stage.camera.position,
  }),
);
window.__travel = (meters) => {
  travel = meters;
  window.__step?.(0.001);
};
window.__stats = () => {
  const { calls, triangles } = stage.renderer.info.render;
  return { calls, triangles, build: Math.round(build) };
};
Object.assign(window, { __stage: stage, __island: island });
stage.start();
