import type { IUniform, Material } from 'three';

interface ShaderPatch {
  // Tells apart the programs of materials that share the same class.
  name: string;
  uniforms: Record<string, IUniform>;
  // Code that takes the place of `#include <key>`.
  vertex: Record<string, string>;
  fragment: Record<string, string>;
}

function replaceChunks(source: string, chunks: Record<string, string>): string {
  return Object.entries(chunks).reduce(
    (code, [chunk, replacement]) => code.replace(`#include <${chunk}>`, replacement),
    source,
  );
}

export function patchShader(
  material: Material,
  { name, uniforms, vertex, fragment }: ShaderPatch,
): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = replaceChunks(shader.vertexShader, vertex);
    shader.fragmentShader = replaceChunks(shader.fragmentShader, fragment);
  };
  material.customProgramCacheKey = () => name;
}
