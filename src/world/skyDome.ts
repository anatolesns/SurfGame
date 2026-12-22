import { BackSide, Mesh, ShaderMaterial, SphereGeometry, type IUniform } from 'three';
import { skyGlsl } from '@src/world/skyGlsl';

const fragment = /* glsl */ `
  uniform vec3 uSunDirection, uSunColor, uSkyGlow;
  ${skyGlsl}
  uniform float uStars, uTime;
  varying vec3 vDirection;

  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  vec3 stars(vec3 d, float cells, float rarity) {
    vec3 p = d * cells, i = floor(p), f = fract(p) - 0.5;
    float h = hash(i);
    if (h < rarity) return vec3(0.0);
    vec3 offset = (vec3(hash(i + 7.1), hash(i + 3.3), hash(i + 5.7)) - 0.5) * 0.6;
    float size = length(f - offset);
    float level = pow((h - rarity) / (1.0 - rarity), 3.0);
    float twinkle = 0.75 + 0.25 * sin(uTime * (2.0 + 4.0 * hash(i + 1.7)) + h * 90.0);
    vec3 tint = mix(vec3(1.0, 0.82, 0.66), vec3(0.72, 0.84, 1.0), hash(i + 9.2));
    return tint * (0.35 + 2.6 * level) * twinkle * smoothstep(0.16, 0.02, size);
  }

  void main() {
    vec3 d = normalize(vDirection);
    vec4 sky = skyMap(vec3(d.x, max(d.y, 0.0), d.z), 0.0);
    vec3 color = sky.rgb;
    float s = dot(d, uSunDirection);
    float disc = smoothstep(0.99990, 0.99994, s);
    if (uStars > 0.01) {
      float high = smoothstep(0.02, 0.3, d.y);
      vec3 field = stars(d, 60.0, 0.975) * 1.7 + stars(d, 125.0, 0.93) + stars(d, 210.0, 0.9) * 0.5;
      color += field * uStars * uStars * high * sky.a * (1.0 - disc);
    }
    // At night the disc is the moon, with its seas.
    vec3 east = normalize(cross(uSunDirection, vec3(0.0, 1.0, 0.0)));
    vec2 q = vec2(dot(d, east), d.y - uSunDirection.y) * 75.0;
    float seas = 0.72 + 0.28 * sin(q.x * 5.0 + sin(q.y * 6.0) * 1.3) * sin(q.y * 4.3 + 1.1);
    color += uSunColor * disc * sky.a * mix(26.0, 7.0 * seas, step(0.5, uStars));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Follows the camera and is drawn behind everything.
export function createSkyDome(uniforms: Record<string, IUniform>): Mesh {
  const dome = new Mesh(
    new SphereGeometry(1, 32, 24),
    new ShaderMaterial({
      uniforms,
      side: BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vDirection;
        void main() {
          vDirection = position;
          vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: fragment,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}
