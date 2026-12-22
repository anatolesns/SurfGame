import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from 'three';
import { createSprayAtlas } from '@src/life/effects/sprayAtlas';
import { sprayFragment, sprayVertex } from '@src/life/effects/sprayShader';
import { type WaterHeight } from '@src/life/frame';
import { type LifeUniforms } from '@src/life/uniforms';

export interface Particle {
  // Landmark coordinates, and height above the water: the spray stays with it.
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  // Seconds before it shows up.
  delay: number;
  life: number;
  from: number;
  to: number;
  // Cell of the atlas.
  kind: number;
  spin: number;
  opacity: number;
  // Share of gravity it feels.
  weight: number;
}

export interface Spray {
  readonly mesh: Mesh;
  emit(particle: Particle): void;
  update(time: number, travel: number): void;
}

const CAPACITY = 640;

export function createSpray(shared: LifeUniforms, waterHeight: WaterHeight): Spray {
  const geometry = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(1, 1);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setIndex(quad.getIndex());
  geometry.instanceCount = CAPACITY;
  const attribute = (name: string, size: number) => {
    const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * size), size);
    geometry.setAttribute(name, data);
    return data;
  };
  // Position, and height of the water below.
  const origin = attribute('origin', 4);
  const motion = attribute('motion', 3);
  const span = attribute('span', 4);
  const look = attribute('look', 4);

  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: {
        ...UniformsUtils.clone(UniformsLib.fog),
        ...shared,
        uAtlas: { value: createSprayAtlas() },
      },
      vertexShader: sprayVertex,
      fragmentShader: sprayFragment,
      transparent: true,
      depthWrite: false,
      fog: true,
    }),
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;

  let clock = 0;
  let next = 0;
  let quietAt = 0;
  let coast = 0;

  return {
    mesh,
    emit(p) {
      const birth = clock + p.delay;
      const water = waterHeight(p.x - coast, p.z);
      origin.setXYZW(next, p.x, p.y + water, p.z, water);
      motion.setXYZ(next, p.vx, p.vy, p.vz);
      span.setXYZW(next, birth, p.life, p.from, p.to);
      look.setXYZW(next, p.kind, p.spin, p.opacity, p.weight);
      origin.needsUpdate = motion.needsUpdate = span.needsUpdate = look.needsUpdate = true;
      quietAt = Math.max(quietAt, birth + p.life);
      next = (next + 1) % CAPACITY;
    },
    update(time, travel) {
      clock = time;
      coast = travel;
      mesh.visible = time < quietAt;
    },
  };
}
