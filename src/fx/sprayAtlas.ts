import {
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  type Texture,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { createFullscreenPass } from '@src/core/fullscreen';

// 4 x 4 sprites, one kind per row: scattered drops, fine mist, torn sheets, soft puffs.
export function createSprayAtlas(renderer: WebGLRenderer): Texture {
  const target = new WebGLRenderTarget(1024, 1024, {
    format: RGBAFormat,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  createFullscreenPass(/* glsl */ `
    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
    }
    float fbm(vec2 p) {
      float s = 0.0, a = 0.5;
      for (int i = 0; i < 5; i++) { s += a * noise(p); a *= 0.5; p = p * 2.03 + 7.1; }
      return s;
    }
    float drops(vec2 p, float seed, float count, float size) {
      float v = 0.0;
      for (float i = 0.0; i < count; i++) {
        float a = hash(vec2(i, seed)) * 6.2832;
        float r = pow(hash(vec2(i, seed + 3.0)), 0.8) * 0.44;
        float s = size * (0.25 + pow(hash(vec2(i, seed + 7.0)), 3.0) * 1.2);
        v = max(v, smoothstep(s, s * 0.35, length(p - vec2(cos(a), sin(a)) * r)) * (0.5 + 0.5 * hash(vec2(i, seed + 5.0))));
      }
      return v;
    }
    void main() {
      vec2 g = vUv * 4.0, cell = floor(g), p = fract(g) - 0.5;
      float seed = cell.x * 13.7 + cell.y * 41.3 + 1.0;
      float r = length(p);
      float rim = smoothstep(0.5, 0.3, r);
      float v;
      if (cell.y < 0.5) {
        v = drops(p, seed, 34.0, 0.024);
      } else if (cell.y < 1.5) {
        v = smoothstep(0.5, 0.0, r) * (0.35 + 0.9 * fbm(p * 7.0 + seed)) * 0.7 + drops(p, seed, 46.0, 0.011) * 0.8;
      } else if (cell.y < 2.5) {
        // Torn sheet: ragged filaments with holes.
        vec2 q = p + 0.12 * vec2(fbm(p * 5.0 + seed), fbm(p * 5.0 - seed));
        float web = abs(fbm(q * vec2(9.0, 5.0) + seed) - 0.5);
        v = smoothstep(0.11, 0.0, web) * 0.75 + smoothstep(0.52, 0.8, fbm(q * 8.0 - seed)) * 0.7;
        v = v * smoothstep(0.48, 0.12, r) + drops(p, seed, 34.0, 0.022);
      } else {
        float lump = fbm(p * 5.0 + seed);
        v = smoothstep(0.08, 0.75, (1.0 - r * 2.0) + (lump - 0.5) * 0.9) * (0.55 + 0.6 * fbm(p * 13.0 - seed));
      }
      outColor = vec4(clamp(v * rim, 0.0, 1.0));
    }
  `).render(renderer, target);
  return target.texture;
}
