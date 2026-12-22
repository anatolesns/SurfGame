export const downsampleFragment = /* glsl */ `
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  uniform float uFirst;

  vec3 tap(vec2 offset) {
    vec3 c = min(texture(uSource, vUv + offset * uTexel).rgb, vec3(40.0));
    if (uFirst > 0.5) {
      // One undefined pixel would spread over the whole picture.
      if (any(isnan(c)) || any(isinf(c))) return vec3(0.0);
      // Keep what is brighter than the scene, and tame lone sparkles.
      float peak = max(c.r, max(c.g, c.b));
      c *= smoothstep(0.75, 2.2, peak);
      c /= 1.0 + 0.16 * peak;
    }
    return c;
  }

  void main() {
    vec3 inner = tap(vec2(-1, -1)) + tap(vec2(1, -1)) + tap(vec2(-1, 1)) + tap(vec2(1, 1));
    vec3 edges = tap(vec2(-2, 0)) + tap(vec2(2, 0)) + tap(vec2(0, -2)) + tap(vec2(0, 2));
    vec3 corners = tap(vec2(-2, -2)) + tap(vec2(2, -2)) + tap(vec2(-2, 2)) + tap(vec2(2, 2));
    outColor = vec4(inner * 0.125 + tap(vec2(0)) * 0.125 + edges * 0.0625 + corners * 0.03125, 1.0);
  }
`;

export const upsampleFragment = /* glsl */ `
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  uniform float uStrength;

  void main() {
    vec3 sum = texture(uSource, vUv).rgb * 4.0;
    for (int i = 0; i < 4; i++) {
      float angle = 1.5707963 * float(i);
      vec2 axis = vec2(cos(angle), sin(angle));
      sum += texture(uSource, vUv + axis * uTexel).rgb * 2.0;
      sum += texture(uSource, vUv + (axis + axis.yx * vec2(-1.0, 1.0)) * uTexel).rgb;
    }
    outColor = vec4(sum / 16.0 * uStrength, 1.0);
  }
`;

export const compositeFragment = /* glsl */ `
  uniform sampler2D uColor, uBloom;
  uniform float uAspect, uExposure, uBloomStrength, uVignette, uRush, uDrops, uUnderwater, uFade, uTime;
  uniform vec3 uDeep, uShallow;
  uniform vec2 uFocus;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // Drops running on the lens, thinner around the surfer: how they bend the picture.
  vec2 lensDrops(vec2 uv, float shift, float cells, float speed) {
    vec2 aspect = vec2(uAspect, 1.0);
    vec2 p = (uv + shift) * aspect * cells;
    float column = floor(p.x);
    p.y += uTime * speed * (0.35 + hash(vec2(column, 3.0))) + hash(vec2(column, 9.0)) * 10.0;
    vec2 cell = floor(p), f = fract(p) - 0.5;
    float h = hash(cell);
    vec2 center = (vec2(hash(cell + 1.7), hash(cell + 4.1)) - 0.5) * 0.55;
    vec2 q = (f - center) * vec2(1.0, 0.78);
    float radius = 0.05 + 0.24 * h * h;
    float inside = smoothstep(radius, radius * 0.55, length(q)) * step(1.0 - uDrops * 0.75, hash(cell + 8.3));
    float away = distance(uv * aspect - (f - center) / cells, uFocus * aspect);
    return -q / radius * 0.035 * inside * smoothstep(0.16, 0.3, away);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
  }

  float cloud(vec2 p) {
    float sum = 0.0, weight = 0.5;
    for (int i = 0; i < 5; i++) {
      sum += weight * noise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7;
      weight *= 0.5;
    }
    return sum;
  }

  // Bubbles with bright rims, on their way up.
  float bubbles(vec2 p, float cells, float speed) {
    p *= cells;
    p.y -= uTime * speed;
    p.x += 0.25 * sin(p.y * 1.4 + uTime * 2.0);
    vec2 cell = floor(p), f = fract(p) - 0.5;
    vec2 center = (vec2(hash(cell + 1.7), hash(cell + 4.1)) - 0.5) * 0.6;
    float size = hash(cell);
    float d = length(f - center) / (0.03 + 0.17 * size * size);
    return step(0.4, hash(cell + 8.3)) * smoothstep(1.0, 0.86, d) * (0.12 + 0.88 * smoothstep(0.5, 0.95, d));
  }

  // Rolled under the wave: light falls in shafts through the churned water.
  vec3 abyss(vec2 centered) {
    float roll = 0.55 * sin(uTime * 1.9);
    vec2 p = centered * vec2(uAspect, 1.0) * 1.1;
    p = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * p;
    vec2 ray = p - vec2(-0.12, 0.7);
    float far = length(ray), angle = atan(ray.x, -ray.y);
    float shafts = noise(vec2(angle * 6.0, uTime * 0.8)) * 0.6 + noise(vec2(angle * 17.0 + 4.0, uTime * 1.3)) * 0.4;
    shafts = smoothstep(0.42, 0.86, shafts) * exp(-far * 1.15);
    float up = smoothstep(-0.8, 0.75, p.y);
    vec3 color = mix(uDeep, uShallow * 0.42, up * up);
    color += uShallow * (1.9 * exp(-far * 2.9) + 1.1 * shafts);
    vec2 q = p * 1.5 + vec2(uTime * 0.45, -uTime * 0.3);
    float churned = cloud(q + 0.9 * cloud(q * 1.4 - uTime * 0.25));
    float foam = smoothstep(0.42, 0.78, churned + 0.42 * (p.y - 0.12));
    color = mix(color, (uShallow * 0.75 + 0.12) * (0.35 + 0.9 * churned + 0.4 * up), foam * 0.8);
    float rising = bubbles(p, 5.0, 1.6) + bubbles(p + 0.31, 11.0, 2.4) + bubbles(p + 0.73, 21.0, 3.1);
    return color + (uShallow + 0.12) * rising * (0.3 + 0.7 * up);
  }

  // Filmic curve per channel (Uchimura): firm contrast, colors stay rich until they are bright.
  vec3 film(vec3 x) {
    const float P = 1.0, a = 1.0, m = 0.24, l = 0.36, c = 1.22;
    float l0 = (P - m) * l / a, S0 = m + l0, S1 = m + a * l0, C2 = a * P / (P - S1);
    vec3 w0 = 1.0 - smoothstep(0.0, m, x), w2 = step(m + l0, x), w1 = 1.0 - w0 - w2;
    vec3 toe = m * pow(x / m, vec3(c));
    vec3 shoulder = P - (P - S1) * exp(-C2 * (x - S0) / P);
    return toe * w0 + (m + a * (x - m)) * w1 + shoulder * w2;
  }

  void main() {
    vec2 uv = vUv;
    vec2 centered = uv - 0.5;
    if (uDrops > 0.001) {
      uv += lensDrops(vUv, 0.0, 5.0, 0.55) + lensDrops(vUv, 0.37, 11.0, 0.2);
    }

    vec3 color = texture(uColor, uv).rgb;
    if (uRush > 0.001) {
      float reach = uRush * smoothstep(0.12, 0.7, length(centered));
      float jitter = hash(gl_FragCoord.xy);
      vec3 sum = color;
      for (int i = 1; i < 8; i++) {
        sum += texture(uColor, uv - centered * reach * 0.13 * (float(i) + jitter - 0.5) / 7.0).rgb;
      }
      color = sum / 8.0;
    }
    color += texture(uBloom, uv).rgb * uBloomStrength;
    if (uUnderwater > 0.001) {
      // The water climbs along the lens.
      float line = vUv.y + 0.045 * sin(vUv.x * 7.0 + uTime * 4.0) + 0.018 * sin(vUv.x * 23.0 - uTime * 7.0);
      float depth = uUnderwater * 1.3 - 0.12 - line;
      color = mix(color, abyss(centered), smoothstep(0.0, 0.012, depth));
      color += (uShallow + 0.25) * smoothstep(0.05, 0.0, abs(depth - 0.01));
    }

    color *= uExposure * (1.0 - uVignette * smoothstep(0.25, 1.05, length(centered * vec2(1.12, 1.0)) * 1.42));
    color = film(clamp(color, 0.0, 60.0));
    color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 1.07);
    color *= 1.0 - uFade;

    vec3 encoded = mix(color * 12.92, 1.055 * pow(max(color, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
    encoded += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0 * 1.5;
    outColor = vec4(encoded, 1.0);
  }
`;
