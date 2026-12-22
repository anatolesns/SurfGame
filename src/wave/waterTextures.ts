import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  type Texture,
  UnsignedByteType,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { createFullscreenPass } from '@src/core/fullscreen';
import { createRandom } from '@src/core/random';

const RIPPLE_WAVES = 72;

export interface WaterTextures {
  // Tileable: slope x, slope y, height, squared slope (its mips give the lost roughness).
  ripples: Texture;
  // Tileable: large lace, fine lace, soft clouds, bubbles.
  foam: Texture;
}

function createTarget(size: number, type: typeof HalfFloatType | typeof UnsignedByteType) {
  return new WebGLRenderTarget(size, size, {
    type,
    format: RGBAFormat,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    anisotropy: 8,
    depthBuffer: false,
  });
}

// Integer wave vectors keep the texture tileable. The wind blows along +y.
function rippleWaves(): Vector4[] {
  const random = createRandom(7);
  return Array.from({ length: RIPPLE_WAVES }, (_, i) => {
    const frequency = 2.2 + 30 * Math.pow(i / RIPPLE_WAVES, 1.7);
    const angle = Math.PI / 2 + (random() + random() + random() - 1.5) * 1.5;
    const kx = Math.round(Math.cos(angle) * frequency);
    const ky = Math.round(Math.sin(angle) * frequency) || 1;
    const amplitude = 0.06 / Math.pow(Math.hypot(kx, ky), 1.45);
    return new Vector4(kx, ky, amplitude, random() * Math.PI * 2);
  });
}

export function createWaterTextures(renderer: WebGLRenderer): WaterTextures {
  const ripples = createTarget(512, HalfFloatType);
  createFullscreenPass(
    `uniform vec4 uWaves[${RIPPLE_WAVES}];
    void main() {
      vec2 slope = vec2(0.0);
      float height = 0.0;
      for (int i = 0; i < ${RIPPLE_WAVES}; i++) {
        vec4 w = uWaves[i];
        float p = 6.2831853 * dot(w.xy, vUv) + w.w;
        // Sharpened crests: exp(sin - 1) keeps long troughs and short peaks.
        float e = exp(sin(p) - 1.0);
        height += w.z * e;
        slope += w.z * e * cos(p) * 6.2831853 * w.xy;
      }
      outColor = vec4(slope, height, dot(slope, slope));
    }`,
    { uWaves: { value: rippleWaves() } },
  ).render(renderer, ripples);

  const foam = createTarget(1024, UnsignedByteType);
  createFullscreenPass(`
    vec2 hash2(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.xx + q.yz) * q.zy);
    }
    float valueNoise(vec2 p, float period) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash2(mod(i, period)).x;
      float b = hash2(mod(i + vec2(1, 0), period)).x;
      float c = hash2(mod(i + vec2(0, 1), period)).x;
      float d = hash2(mod(i + vec2(1, 1), period)).x;
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm(vec2 p, float period) {
      float s = 0.0, a = 0.5;
      for (int i = 0; i < 5; i++) {
        s += a * valueNoise(p * period, period);
        period *= 2.0;
        a *= 0.5;
      }
      return s / 0.97;
    }
    // 1 on the filaments between cells, falling to 0 in the middle of the holes.
    float lace(vec2 uv, float cells, float seed) {
      vec2 p = uv * cells;
      vec2 cell = floor(p), f = fract(p);
      float f1 = 8.0, f2 = 8.0;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y);
          vec2 o = hash2(mod(cell + g, cells) + seed);
          float d = length(g + o - f);
          if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
        }
      }
      return 1.0 - smoothstep(0.0, 0.85, pow(f2 - f1, 0.72));
    }
    void main() {
      vec2 warp = vec2(fbm(vUv, 4.0), fbm(vUv + 0.37, 4.0)) - 0.5;
      vec2 fine = vec2(fbm(vUv + 0.61, 13.0), fbm(vUv + 0.13, 13.0)) - 0.5;
      vec2 p = vUv + warp * 0.2 + fine * 0.035;
      float clouds = fbm(vUv + warp * 0.1, 5.0);
      float big = lace(p, 7.0, 3.0);
      float middle = lace(p + 0.31, 15.0, 11.0);
      float small = lace(p + 0.7, 34.0, 23.0);
      float bubbles = lace(vUv + fine * 0.02, 74.0, 41.0);
      float large = clamp(big * 0.62 + middle * 0.3 + small * 0.16 + (clouds - 0.5) * 0.35, 0.0, 1.0);
      float thin = clamp(middle * 0.5 + small * 0.42 + bubbles * 0.12 + (clouds - 0.5) * 0.3, 0.0, 1.0);
      outColor = vec4(large, thin, clouds, bubbles * 0.6 + small * 0.4);
    }`).render(renderer, foam);

  return { ripples: ripples.texture, foam: foam.texture };
}
