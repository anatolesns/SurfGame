import { type Material, Mesh, type Object3D, ShaderChunk, ShaderMaterial } from 'three';
import { type SkyUniforms } from '@src/world/sky';
import { skyGlsl } from '@src/world/skyGlsl';

// Distant things melt into the sky right behind them, like the ocean does.
export function installSkyFog(): void {
  ShaderChunk.fog_pars_vertex = /* glsl */ `
    #ifdef USE_FOG
      varying vec3 vFogRay;
    #endif`;
  ShaderChunk.fog_vertex = /* glsl */ `
    #ifdef USE_FOG
      vFogRay = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
    #endif`;
  ShaderChunk.fog_pars_fragment = /* glsl */ `
    #ifdef USE_FOG
      varying vec3 vFogRay;
      uniform float fogDensity;
      ${skyGlsl}
    #endif`;
  ShaderChunk.fog_fragment = /* glsl */ `
    #ifdef USE_FOG
      float fogDistance = length(vFogRay);
      vec3 fogDirection = vFogRay / max(fogDistance, 0.001);
      vec3 fogSky = skyColor(normalize(vec3(fogDirection.x, max(fogDirection.y, 0.004), fogDirection.z)), 6.0);
      float fogDepth = fogDensity * fogDistance;
      gl_FragColor.rgb = mix(fogSky, gl_FragColor.rgb, exp(-fogDepth * fogDepth));
    #endif`;
}

const connected = new WeakSet<Material>();

// Gives the sky to every fogged material under `root`.
export function connectSkyFog(root: Object3D, sky: SkyUniforms): void {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const materials: Material[] = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const material of materials) {
      if (connected.has(material)) continue;
      connected.add(material);
      if (material instanceof ShaderMaterial) {
        Object.assign(material.uniforms, sky);
        continue;
      }
      const prepare = material.onBeforeCompile.bind(material);
      // The default key is the source of onBeforeCompile, which becomes the same for everyone.
      const key = material.customProgramCacheKey();
      material.customProgramCacheKey = () => key;
      material.onBeforeCompile = (shader, renderer) => {
        prepare(shader, renderer);
        Object.assign(shader.uniforms, sky);
      };
    }
  });
}
