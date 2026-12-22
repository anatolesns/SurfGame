import {
  ClampToEdgeWrapping,
  type Data3DTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  type Texture,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { createFullscreenPass } from '@src/core/fullscreen';
import { type Ambience, type AmbienceId } from '@src/world/ambience';

const WIDTH = 4096;
const HEIGHT = 1024;

interface CloudSettings {
  // Share of the sky covered by cumulus, in [0, 1].
  coverage: number;
  density: number;
  // Altitudes of the cumulus layer, in kilometers.
  base: number;
  top: number;
  // Thin ice clouds high above.
  cirrus: number;
  seed: number;
}

const CLOUDS: Record<AmbienceId, CloudSettings> = {
  aube: { coverage: 0.5, density: 8, base: 1.5, top: 3.2, cirrus: 0.75, seed: 3.7 },
  zenith: { coverage: 0.5, density: 13, base: 1.2, top: 3.6, cirrus: 0.3, seed: 11.3 },
  couchant: { coverage: 0.47, density: 11, base: 1.6, top: 3.5, cirrus: 1, seed: 27.4 },
  nuit: { coverage: 0.3, density: 8, base: 1.6, top: 3, cirrus: 0.3, seed: 31.9 },
};

export interface SkyBake {
  readonly texture: Texture;
  // Renders the next tiles; returns true once the whole sky is ready.
  advance(tiles: number): boolean;
  dispose(): void;
}

const fragment = /* glsl */ `
  uniform sampler3D uNoise;
  uniform vec3 uSun, uSunColor, uZenith, uHorizon, uGlow;
  uniform vec4 uCloud;
  uniform float uCirrus, uSeed, uStars;

  const float EARTH = 6371.0;
  const float PI = 3.14159265;

  vec3 skyDirection(vec2 uv) {
    // Inverse of s * (1.3 - 0.3 s^2), by Newton iterations.
    float target = uv.x * 2.0 - 1.0, s = target;
    for (int i = 0; i < 5; i++) s -= (s * (1.3 - 0.3 * s * s) - target) / (1.3 - 0.9 * s * s);
    float azimuth = s * PI;
    float elevation = (1.0 - sqrt(max(1.0 - uv.y, 0.0))) * PI * 0.5;
    return vec3(cos(elevation) * cos(azimuth), sin(elevation), cos(elevation) * sin(azimuth));
  }

  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return texture(uNoise, (i + f + 0.5) / 64.0).r;
  }

  // Rounded lumps, 1 at their heart.
  float billow(vec3 p) {
    return dot(texture(uNoise, p).gba, vec3(0.56, 0.29, 0.15));
  }

  float fbm(vec3 p, int octaves) {
    float s = 0.0, a = 0.5, total = 0.0;
    for (int i = 0; i < octaves; i++) {
      s += a * noise(p);
      total += a;
      a *= 0.5;
      p = p * 2.03 + vec3(3.1, 7.7, 1.9);
    }
    return s / total;
  }

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  vec3 clearSky(vec3 d) {
    float up = max(d.y, 0.0);
    float s = max(dot(d, uSun), 0.0);
    float low = max(1.0 - uSun.y * 1.6, 0.0);
    vec2 flat_ = normalize(d.xz + 1e-5), sunFlat = normalize(uSun.xz);
    float side = dot(flat_, sunFlat) * 0.5 + 0.5;
    // The horizon is warm near the sun and turns rosy, then bluish, away from it.
    vec3 horizon = mix(mix(uHorizon, uZenith, 0.42) * vec3(1.06, 0.94, 1.1), uHorizon, pow(side, 1.4));
    vec3 c = mix(horizon, uZenith, 1.0 - exp(-up * mix(3.6, 4.4, low)));
    float band = exp(-up * 9.0) * low;
    c += uGlow * (0.24 * pow(side, 7.0) * band + 0.12 * pow(s, 6.0) + 0.22 * pow(s, 45.0) + 0.6 * pow(s, 600.0));
    return c;
  }

  float altitude(vec3 p) {
    return p.y + dot(p.xz, p.xz) / (2.0 * EARTH);
  }

  float cumulus(vec3 p, bool fine) {
    float h = (altitude(p) - uCloud.z) / (uCloud.w - uCloud.z);
    if (h <= 0.0 || h >= 1.0) return 0.0;
    // Banks a few kilometers wide, made of towers of uneven height.
    float field = fbm(vec3(p.x * 0.3, uSeed, p.z * 0.3), 4);
    float heart = smoothstep(1.0 - uCloud.x, 1.34 - uCloud.x, field);
    if (heart <= 0.0) return 0.0;
    float top = mix(0.16, 1.0, heart * (0.45 + 0.75 * noise(vec3(p.x * 1.15, uSeed + 4.0, p.z * 1.15))));
    float shape = heart * smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(top * 0.35, top, h));
    float density = shape + (billow(p * 0.31 + uSeed) - 1.0) * 0.72;
    if (density <= 0.0) return 0.0;
    if (fine) {
      // Cauliflower on top, wisps under the base.
      float lumps = billow(p * 1.3 + uSeed * 0.7) * 0.64 + billow(p * 4.1 + uSeed * 0.3) * 0.36;
      lumps = mix(1.0 - lumps, lumps, smoothstep(0.02, 0.2, h));
      density -= (1.0 - lumps) * 0.62 * (1.0 - density);
    }
    return clamp(density * 3.0, 0.0, 1.0);
  }

  float phase(float c, float g) {
    float k = 1.0 + g * g - 2.0 * g * c;
    return (1.0 - g * g) / (12.566 * k * sqrt(k));
  }

  void main() {
    vec3 d = skyDirection(vUv);
    vec3 color = clearSky(d);
    float clear = 1.0;
    float c = dot(d, uSun);

    if (uStars > 0.01) {
      vec3 axis = normalize(vec3(0.35, 0.5, -0.79));
      float lane = dot(d, axis);
      float dust = fbm(d * 5.0 + 9.0, 5), fine = fbm(d * 17.0, 5);
      float band = exp(-lane * lane * 14.0) * smoothstep(0.3, 0.85, dust * 0.7 + fine * 0.4);
      // Dark clouds split the bright core.
      float rift = exp(-lane * lane * 130.0) * smoothstep(0.46, 0.66, fbm(d * 8.0 + 21.0, 5));
      vec3 haze = mix(vec3(0.03, 0.06, 0.13), vec3(0.14, 0.15, 0.2), exp(-lane * lane * 60.0));
      color += uStars * band * haze * (1.0 - 0.75 * rift);
    }

    // Cirrus: stretched and combed by the wind.
    float ice = (sqrt(pow(EARTH * d.y, 2.0) + 2.0 * EARTH * 9.0) - EARTH * d.y);
    vec2 q = d.xz * ice * 0.055 + uSeed;
    q += 0.55 * vec2(fbm(vec3(q * 0.9, 1.0), 4), fbm(vec3(q * 0.9, 7.0), 4));
    float strands = fbm(vec3(q.x * 0.9 + q.y * 0.5, q.y * 4.2 - q.x * 1.9, 2.0), 6);
    float veil = smoothstep(0.46, 0.86, strands * (0.72 + 0.6 * fbm(vec3(q * 0.35, 4.0), 3)));
    veil *= uCirrus * 0.72 * smoothstep(0.0, 0.09, d.y);
    vec3 iceColor = uSunColor * (0.11 + 0.34 * phase(c, 0.72)) + uHorizon * 0.22 + uZenith * 0.3;
    color = mix(color, iceColor, veil);
    clear *= 1.0 - 0.7 * veil;

    // Cumulus, marched through a curved layer.
    float b = EARTH * d.y;
    float enter = sqrt(b * b + 2.0 * EARTH * uCloud.z) - b;
    float leave = min(sqrt(b * b + 2.0 * EARTH * uCloud.w) - b, enter + 34.0);
    if (enter < 95.0) {
      const int STEPS = 190;
      float size = (leave - enter) / float(STEPS);
      float t = enter + size * hash(gl_FragCoord.xy);
      float light = 1.0, seen = 0.0, weight = 0.0;
      vec3 sum = vec3(0.0);
      float forward = 0.5 * phase(c, 0.8) + 0.3 * phase(c, -0.15) + 0.13;
      for (int i = 0; i < STEPS && light > 0.015; i++, t += size) {
        vec3 p = d * t;
        float density = cumulus(p, true);
        if (density <= 0.002) continue;
        float depth = 0.0, reach = 0.05;
        for (int j = 0; j < 7; j++) {
          depth += cumulus(p + uSun * reach, j < 3) * reach;
          reach *= 1.7;
        }
        float h = clamp((altitude(p) - uCloud.z) / (uCloud.w - uCloud.z), 0.0, 1.0);
        float beer = max(exp(-depth * uCloud.y * 0.62), 0.32 * exp(-depth * uCloud.y * 0.14));
        float powder = 1.0 - 0.65 * exp(-density * 3.2);
        vec3 ambient = uZenith * mix(1.0, 1.35, h) + uHorizon * (0.14 + 0.24 * uSun.y);
        vec3 radiance = uSunColor * beer * powder * forward * 1.9 + ambient * (0.6 + 0.4 * h);
        float absorbed = 1.0 - exp(-density * uCloud.y * size);
        sum += light * absorbed * radiance;
        seen += light * absorbed * t;
        weight += light * absorbed;
        light *= 1.0 - absorbed;
      }
      if (weight > 0.0) {
        float far = 1.0 - exp(-seen / weight / 58.0);
        color = mix(color * light + sum, color, far * 0.92);
        clear *= mix(light, 1.0, far * 0.6);
      }
    }
    outColor = vec4(max(color, 0.0), clear);
  }
`;

export function createSkyBake(
  renderer: WebGLRenderer,
  id: AmbienceId,
  ambience: Ambience,
  noise: Data3DTexture,
  tilesAcross = 16,
  tilesDown = 4,
): SkyBake {
  const target = new WebGLRenderTarget(WIDTH, HEIGHT, {
    type: HalfFloatType,
    format: RGBAFormat,
    wrapS: RepeatWrapping,
    wrapT: ClampToEdgeWrapping,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  const cloud = CLOUDS[id];
  const pass = createFullscreenPass(fragment, {
    uNoise: { value: noise },
    uSun: { value: ambience.sunDirection },
    uSunColor: { value: ambience.sunColor },
    uZenith: { value: ambience.skyZenith },
    uHorizon: { value: ambience.skyHorizon },
    uGlow: { value: ambience.skyGlow },
    uCloud: { value: new Vector4(cloud.coverage, cloud.density, cloud.base, cloud.top) },
    uCirrus: { value: cloud.cirrus },
    uSeed: { value: cloud.seed },
    uStars: { value: ambience.stars },
  });
  const total = tilesAcross * tilesDown;
  let done = 0;

  return {
    texture: target.texture,
    advance(tiles) {
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      target.scissorTest = true;
      for (let i = 0; i < tiles && done < total; i++, done++) {
        const width = WIDTH / tilesAcross;
        const height = HEIGHT / tilesDown;
        const column = done % tilesAcross;
        const row = Math.floor(done / tilesAcross);
        target.scissor.set(column * width, row * height, width, height);
        target.texture.generateMipmaps = done === total - 1;
        pass.render(renderer, target);
      }
      renderer.autoClear = autoClear;
      return done >= total;
    },
    dispose: () => target.dispose(),
  };
}
