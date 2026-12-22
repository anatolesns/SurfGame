import { SPRAY } from '@src/life/effects/sprayAtlas';

// Every particle is a closed-form path: spawning is the only work done on the CPU.
export const sprayVertex = /* glsl */ `
  // position, height of the water below
  attribute vec4 origin;
  attribute vec3 motion;
  // birth, life, first size, last size
  attribute vec4 span;
  // cell, spin, opacity, weight
  attribute vec4 look;

  uniform float uLifeTime, uTravel;
  uniform vec3 uSunDirection;

  varying vec2 vCell;
  varying float vAlpha, vToward, vHeight, vDepth;

  #include <common>
  #include <fog_pars_vertex>
  #include <logdepthbuf_pars_vertex>

  void main() {
    float age = uLifeTime - span.x;
    float k = age / span.y;
    float alive = step(0.0, k) * step(k, 1.0);
    vec3 center = origin.xyz + motion * age * (1.0 - 0.25 * k);
    center.y -= 4.9 * look.w * age * age;
    center.x -= uTravel;
    float size = mix(span.z, span.w, 1.0 - (1.0 - k) * (1.0 - k)) * alive;
    float c = cos(look.y), s = sin(look.y);
    vec2 corner = mat2(c, s, -s, c) * position.xy;

    vec3 world = center;
    if (look.x == ${SPRAY.ring}.0) {
      world += vec3(corner.x, 0.0, -corner.y) * size;
      // Same place on screen, but ahead of the ripples that would cut it.
      world = mix(world, cameraPosition, 0.07);
      vDepth = 1.0;
    } else {
      // Crowns stand on their base.
      if (look.x == ${SPRAY.crown}.0) {
        corner = position.xy * vec2(sign(c), 1.0) + vec2(s * 0.3 * (position.y + 0.5), 0.46);
      }
      vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x);
      vec3 up = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y);
      world += (right * corner.x + up * corner.y) * size;
      vDepth = (world.y - origin.w) / (0.3 * size + 0.001);
    }
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vec2 cell = vec2(mod(look.x, 2.0), 1.0 - floor(look.x / 2.0));
    vCell = (cell + 0.5 + position.xy * 0.98) * 0.5;
    vAlpha = look.z * alive * smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.35, 1.0, k));
    vToward = pow(max(dot(normalize(center - cameraPosition), uSunDirection), 0.0), 4.0);
    vHeight = position.y + 0.5;
    #include <logdepthbuf_vertex>
    #include <fog_vertex>
  }
`;

export const sprayFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uSunColor, uAmbientSky, uAmbientGround, uFoam;
  uniform float uBioluminescence;

  varying vec2 vCell;
  varying float vAlpha, vToward, vHeight, vDepth;

  #include <common>
  #include <fog_pars_fragment>
  #include <logdepthbuf_pars_fragment>

  void main() {
    #include <logdepthbuf_fragment>
    // Melts into the water instead of being cut by it.
    float alpha = texture2D(uAtlas, vCell).a * vAlpha * smoothstep(0.0, 1.0, vDepth);
    if (alpha < 0.004) discard;
    vec3 light = mix(uAmbientGround, uAmbientSky, 0.45 + 0.55 * vHeight) * 1.05;
    light += uSunColor * (0.16 + 0.1 * vHeight + 0.26 * vToward);
    vec3 glow = vec3(0.02, 0.42, 0.6) * uBioluminescence * (1.2 - 0.5 * vHeight);
    gl_FragColor = vec4(uFoam * light + glow, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;
