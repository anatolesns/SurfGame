import {
  type Color,
  CustomBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { type LifeUniforms } from '@src/life/uniforms';

export interface WaterMarks {
  readonly mesh: Mesh;
  reset(): void;
  // Broken reflection in front of a hull.
  reflection(x: number, y: number, z: number, width: number, height: number, tone: Color): void;
  // Halo of a lamp and its trail on the water, whose height is `water`.
  lamp(x: number, y: number, z: number, water: number, color: Color): void;
}

const CAPACITY = 24;
const REFLECTION = 0;
const TRAIL = 1;
const HALO = 2;

const vertexShader = /* glsl */ `
  attribute vec3 anchor;
  // width, height, kind, seed
  attribute vec4 shape;
  attribute vec3 tone;
  uniform float uLifeTime;
  varying vec2 vPlace;
  varying vec3 vTone;
  varying float vKind, vHaze, vSeed;
  uniform float uHazeDensity;
  #include <common>
  #include <logdepthbuf_pars_vertex>

  void main() {
    vec3 world = anchor;
    vec2 flatView = anchor.xz - cameraPosition.xz;
    float distance = length(flatView);
    vec2 ahead = flatView / distance;
    vec2 aside = vec2(-ahead.y, ahead.x);
    if (shape.z == ${HALO}.0) {
      float size = max(shape.x, distance * 0.022);
      vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x);
      vec3 up = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y);
      world += (right * position.x + up * position.y) * size;
      world = mix(world, cameraPosition, 0.02);
    } else {
      // On a flat mirror a thing of height h reflects down to this share of its distance.
      float eye = max(cameraPosition.y - anchor.y, 0.3);
      float near = distance * eye / (eye + shape.y);
      float reach = mix(distance, near, 0.5 - position.y);
      world.xz = cameraPosition.xz + ahead * reach + aside * position.x * shape.x * reach / distance;
      // Drawn ahead of the swell that would cut it.
      world = mix(world, cameraPosition, 0.12);
    }
    vPlace = position.xy;
    vTone = tone;
    vKind = shape.z;
    vSeed = shape.w;
    vHaze = exp(-uHazeDensity * uHazeDensity * distance * distance);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

// Premultiplied output: reflections darken the water, lights add to it.
const fragmentShader = /* glsl */ `
  uniform float uLifeTime;
  uniform vec3 uAmbientSky, uAmbientGround;
  varying vec2 vPlace;
  varying vec3 vTone;
  varying float vKind, vHaze, vSeed;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  void main() {
    #include <logdepthbuf_fragment>
    vec3 light = vec3(0.0);
    float cover = 0.0;
    if (vKind == ${HALO}.0) {
      float r = length(vPlace) * 2.0;
      float soft = max(1.0 - r, 0.0);
      light = vTone * (0.3 * soft * soft + 0.9 * smoothstep(0.16, 0.0, r));
    } else {
      float down = 0.5 - vPlace.y;
      // Ripples stretch and break the image, more so away from the hull.
      float wave = sin(down * 46.0 - uLifeTime * 2.3 + vSeed) + sin(down * 27.0 + uLifeTime * 1.7 + vSeed * 2.0);
      float x = vPlace.x * 2.0 + 0.06 * wave * (0.4 + down);
      float across = 1.0 - smoothstep(0.35, 1.0, abs(x) * (1.0 + 0.35 * down));
      float broken = mix(1.0, smoothstep(-1.1, 0.9, wave), 0.25 + 0.75 * down);
      float fade = (1.0 - down) * (1.0 - down) * smoothstep(0.0, 0.04, down);
      if (vKind == ${TRAIL}.0) {
        light = vTone * across * across * broken * (1.0 - down) * smoothstep(0.0, 0.1, down) * 0.26;
      } else {
        cover = across * fade * broken * 0.5;
        light = vTone * (uAmbientSky + uAmbientGround) * 0.5 * cover;
      }
    }
    gl_FragColor = vec4(light * vHaze, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.a = cover * vHaze;
  }
`;

// Everything the boats leave on the surface of the calm water, in one draw call.
export function createWaterMarks(shared: LifeUniforms): WaterMarks {
  const geometry = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(1, 1);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setIndex(quad.getIndex());
  geometry.instanceCount = 0;
  const attribute = (name: string, size: number) => {
    const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * size), size);
    geometry.setAttribute(name, data);
    return data;
  };
  const anchor = attribute('anchor', 3);
  const shape = attribute('shape', 4);
  const tone = attribute('tone', 3);
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: { ...shared },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  const add = (
    kind: number,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    color: Color,
  ) => {
    const i = geometry.instanceCount;
    if (i >= CAPACITY) return;
    anchor.setXYZ(i, x, y, z);
    shape.setXYZW(i, width, height, kind, i * 1.7);
    tone.setXYZ(i, color.r, color.g, color.b);
    geometry.instanceCount = i + 1;
  };

  return {
    mesh,
    reset() {
      geometry.instanceCount = 0;
      anchor.needsUpdate = shape.needsUpdate = tone.needsUpdate = true;
    },
    reflection: (x, y, z, width, height, color) => add(REFLECTION, x, y, z, width, height, color),
    lamp(x, y, z, water, color) {
      add(HALO, x, y, z, 2.6, 2.6, color);
      add(TRAIL, x, water, z, 1.5, (y - water) * 1.5, color);
    },
  };
}
