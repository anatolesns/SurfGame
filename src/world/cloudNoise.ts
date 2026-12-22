import {
  type Data3DTexture,
  LinearFilter,
  RepeatWrapping,
  RGBAFormat,
  WebGL3DRenderTarget,
  type WebGLRenderer,
} from 'three';
import { createFullscreenPass } from '@src/core/fullscreen';

const SIZE = 64;

// Tileable volume: r = white noise (interpolated by the reader), gba = rounded cells of
// decreasing size.
export function createCloudNoise(renderer: WebGLRenderer): Data3DTexture {
  const target = new WebGL3DRenderTarget(SIZE, SIZE, SIZE, {
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    depthBuffer: false,
  });
  target.texture.wrapR = RepeatWrapping;
  const pass = createFullscreenPass(
    `uniform float uSlice;
    vec3 hash3(vec3 p) {
      p = fract(p * vec3(0.1031, 0.1030, 0.0973));
      p += dot(p, p.yxz + 33.33);
      return fract((p.xxy + p.yxx) * p.zyx);
    }
    float cells(vec3 uvw, float count) {
      vec3 p = uvw * count, i = floor(p), f = fract(p);
      float nearest = 1.0;
      for (int z = -1; z <= 1; z++)
        for (int y = -1; y <= 1; y++)
          for (int x = -1; x <= 1; x++) {
            vec3 g = vec3(x, y, z);
            vec3 q = g + hash3(mod(i + g, count) + count) - f;
            nearest = min(nearest, dot(q, q));
          }
      return 1.0 - sqrt(nearest);
    }
    void main() {
      vec3 uvw = vec3(vUv, (uSlice + 0.5) / ${SIZE}.0);
      outColor = vec4(hash3(floor(uvw * ${SIZE}.0) + 0.5).x, cells(uvw, 4.0), cells(uvw, 8.0), cells(uvw, 16.0));
    }`,
    { uSlice: { value: 0 } },
  );
  for (let slice = 0; slice < SIZE; slice++) {
    pass.uniforms.uSlice.value = slice;
    pass.render(renderer, target, slice);
  }
  return target.texture;
}
