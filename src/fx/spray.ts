import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import { type Random, createRandom } from '@src/core/random';
import { createSprayAtlas } from '@src/fx/sprayAtlas';
import { type SprayLight, sprayLightGlsl } from '@src/fx/sprayLight';

const CAPACITY = 3200;

// Rows of the atlas.
export const SPRAY = { drops: 0, mist: 1, sheet: 2, puff: 3 } as const;
export type SprayKind = (typeof SPRAY)[keyof typeof SPRAY];

export interface Particle {
  kind: SprayKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  // Size multiplier reached at the end of its life.
  growth: number;
  seconds: number;
  opacity: number;
  // How strongly the air slows it down, in 1/s.
  drag: number;
  // 1 = falls like water, 0 = floats like mist.
  weight: number;
}

export interface Spray {
  readonly mesh: Mesh;
  readonly random: Random;
  emit(particle: Particle): void;
  // `wind` is the air velocity in the frame of the wave.
  update(dt: number, wind: Vector3): void;
}

const vertexShader = /* glsl */ `
  attribute vec4 aPlace;  // xyz, size
  attribute vec4 aStyle;  // kind, opacity, angle, stretch
  attribute vec2 aDrift;  // screen direction of the stretch
  varying vec2 vUv;
  varying vec3 vToEye;
  varying float vOpacity;
  void main() {
    vec4 center = viewMatrix * vec4(aPlace.xyz, 1.0);
    float c = cos(aStyle.z), s = sin(aStyle.z);
    vec2 corner = mat2(c, s, -s, c) * position.xy * aPlace.w;
    vec4 drift = viewMatrix * vec4(aDrift.x, aDrift.y, 0.0, 0.0);
    corner += drift.xy * dot(corner, normalize(drift.xy + 1e-4)) * aStyle.w;
    center.xy += corner;
    gl_Position = projectionMatrix * center;
    // Tested closer to the eye than it is: the water behind no longer slices the sprite.
    vec4 closer = projectionMatrix * vec4(center.xy, min(center.z + aPlace.w * 0.7, -0.2), 1.0);
    gl_Position.z = closer.z / closer.w * gl_Position.w;
    float cell = floor(fract(aStyle.z * 7.31) * 4.0);
    vUv = (uv + vec2(cell, aStyle.x)) * 0.25;
    vToEye = cameraPosition - aPlace.xyz;
    // Large soft sprites fade out before they cut through the camera.
    float near = smoothstep(0.25, 0.9 + aPlace.w * 0.9, -center.z);
    vOpacity = aStyle.y * near;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  ${sprayLightGlsl}
  varying vec2 vUv;
  varying vec3 vToEye;
  varying float vOpacity;
  void main() {
    float density = texture2D(uAtlas, vUv).r;
    float alpha = density * vOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uFoamColor * sprayLight(vToEye, 1.0 - 0.7 * density), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSpray(renderer: WebGLRenderer, light: SprayLight): Spray {
  const random = createRandom(99);
  const place = new Float32Array(CAPACITY * 4);
  const style = new Float32Array(CAPACITY * 4);
  const drift = new Float32Array(CAPACITY * 2);
  // vx, vy, vz, age, seconds, size, growth, opacity, drag, weight, angle speed
  const FIELDS = 11;
  const live = new Float32Array(CAPACITY * FIELDS);
  let count = 0;

  const quad = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setAttribute('uv', quad.getAttribute('uv'));
  const attributes = {
    aPlace: new InstancedBufferAttribute(place, 4),
    aStyle: new InstancedBufferAttribute(style, 4),
    aDrift: new InstancedBufferAttribute(drift, 2),
  };
  for (const [name, attribute] of Object.entries(attributes)) {
    attribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
  }

  const atlas: Texture = createSprayAtlas(renderer);
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: { ...light, uAtlas: { value: atlas } },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;

  function move(from: number, to: number): void {
    place.copyWithin(to * 4, from * 4, from * 4 + 4);
    style.copyWithin(to * 4, from * 4, from * 4 + 4);
    live.copyWithin(to * FIELDS, from * FIELDS, from * FIELDS + FIELDS);
  }

  return {
    mesh,
    random,
    emit(p) {
      if (count >= CAPACITY) return;
      place.set([p.x, p.y, p.z, p.size], count * 4);
      style.set([p.kind, 0, random() * Math.PI * 2, 0], count * 4);
      live.set(
        [
          p.vx,
          p.vy,
          p.vz,
          0,
          p.seconds,
          p.size,
          p.growth,
          p.opacity,
          p.drag,
          p.weight,
          (random() - 0.5) * 2.4,
        ],
        count * FIELDS,
      );
      count++;
    },
    update(dt, wind) {
      for (let i = 0; i < count; i++) {
        const f = i * FIELDS;
        const age = live[f + 3] + dt;
        if (age >= live[f + 4]) {
          count--;
          if (i < count) move(count, i);
          i--;
          continue;
        }
        live[f + 3] = age;
        const slow = 1 - Math.exp(-live[f + 8] * dt);
        live[f] += (wind.x - live[f]) * slow;
        live[f + 1] += (wind.y - live[f + 1]) * slow - 9.8 * live[f + 9] * dt;
        live[f + 2] += (wind.z - live[f + 2]) * slow;
        const p = i * 4;
        place[p] += live[f] * dt;
        place[p + 1] += live[f + 1] * dt;
        place[p + 2] += live[f + 2] * dt;
        const k = age / live[f + 4];
        place[p + 3] = live[f + 5] * (1 + (live[f + 6] - 1) * Math.sqrt(k));
        style[p + 1] = live[f + 7] * Math.min(1, k * 9) * (1 - k) * (1 - k * 0.4);
        style[p + 2] += live[f + 10] * dt;
        style[p + 3] = Math.min(1.6, live[f + 9] * Math.hypot(live[f], live[f + 1]) * 0.1);
        drift[i * 2] = live[f];
        drift[i * 2 + 1] = live[f + 1];
      }
      geometry.instanceCount = count;
      for (const attribute of Object.values(attributes)) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    },
  };
}
