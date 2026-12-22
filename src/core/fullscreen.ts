import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type IUniform,
  Mesh,
  OrthographicCamera,
  RawShaderMaterial,
  type WebGLRenderer,
  type WebGLRenderTarget,
  GLSL3,
} from 'three';

const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

export interface FullscreenPass {
  uniforms: Record<string, IUniform>;
  // `layer` picks a slice when the target is a volume.
  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null, layer?: number): void;
  // From now on, adds to what the target already holds.
  additive(): void;
}

// Runs a fragment shader over a whole target. The shader reads `vUv` and writes `outColor`.
export function createFullscreenPass(
  fragmentShader: string,
  uniforms: Record<string, IUniform> = {},
  defines: Record<string, string | number> = {},
): FullscreenPass {
  const geometry = new BufferGeometry();
  const corners = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  geometry.setAttribute('position', new BufferAttribute(corners, 3));
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms,
    defines,
    vertexShader: `in vec3 position;
      out vec2 vUv;
      void main() {
        vUv = position.xy * 0.5 + 0.5;
        gl_Position = vec4(position, 1.0);
      }`,
    fragmentShader: `precision highp float;
      precision highp int;
      precision highp sampler2D;
      precision highp sampler3D;
      in vec2 vUv;
      layout(location = 0) out vec4 outColor;
      ${fragmentShader}`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;

  return {
    uniforms,
    additive() {
      material.blending = AdditiveBlending;
      material.transparent = true;
    },
    render(renderer, target, layer = 0) {
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target, layer);
      renderer.render(mesh, camera);
      renderer.setRenderTarget(previous);
    },
  };
}
