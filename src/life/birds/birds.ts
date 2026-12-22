import {
  type BufferGeometry,
  DynamicDrawUsage,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Vector3,
} from 'three';
import { smoothstep } from '@src/core/math';
import { frigatebirdGeometry, ternGeometry } from '@src/life/birds/anatomy';
import { beatWings, type BirdPose, glide, GLIDERS, orient } from '@src/life/birds/flight';
import { createFlock } from '@src/life/birds/flock';
import { createPlumageMaterial } from '@src/life/birds/plumage';
import { type Particle, type Spray } from '@src/life/effects/spray';
import { SPRAY } from '@src/life/effects/sprayAtlas';
import { type LifeFrame } from '@src/life/frame';
import { type LifeUniforms } from '@src/life/uniforms';

export interface Birds {
  readonly meshes: readonly InstancedMesh[];
  play(): void;
  update(frame: LifeFrame): void;
}

// Slightly larger than life, to be read from the wave.
const TERN_SCALE = 2.1;

interface Batch {
  mesh: InstancedMesh;
  add(pose: BirdPose, scale: number): void;
  reset(): void;
}

function createBatch(
  geometry: BufferGeometry,
  uniforms: LifeUniforms,
  wrist: number,
  capacity: number,
): Batch {
  const beat = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  beat.setUsage(DynamicDrawUsage);
  geometry.setAttribute('beat', beat);
  const mesh = new InstancedMesh(geometry, createPlumageMaterial(uniforms, wrist), capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  const matrix = new Matrix4();
  const rotation = new Euler(0, 0, 0, 'YZX');
  const size = new Vector3();
  return {
    mesh,
    add(pose, scale) {
      rotation.set(pose.bank, pose.yaw, pose.pitch);
      matrix.makeRotationFromEuler(rotation).scale(size.setScalar(scale));
      matrix.setPosition(pose.x, pose.y, pose.z);
      mesh.setMatrixAt(mesh.count, matrix);
      beat.setXYZ(mesh.count, pose.arm, pose.hand, pose.sweep);
      mesh.count++;
    },
    reset() {
      mesh.count = 0;
      mesh.instanceMatrix.needsUpdate = true;
      beat.needsUpdate = true;
    },
  };
}

export function createBirds(uniforms: LifeUniforms, spray: Spray): Birds {
  const flock = createFlock(5);
  const gliders = (species: string) => GLIDERS.filter((glider) => glider.species === species);
  const frigatebirds = gliders('frigatebird');
  const terns = gliders('tern');
  const large = createBatch(frigatebirdGeometry(), uniforms, 0.36, frigatebirds.length);
  const small = createBatch(ternGeometry(), uniforms, 0.15, terns.length + flock.size);
  const pose: BirdPose = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    bank: 0,
    arm: 0,
    hand: 0,
    sweep: 0,
  };
  const drops: Particle = {
    x: 0,
    y: 0.1,
    z: 0,
    vx: 0,
    vy: 1.6,
    vz: 0,
    delay: 0,
    life: 0.6,
    from: 0.3,
    to: 0.9,
    kind: SPRAY.drops,
    spin: 0,
    opacity: 0.8,
    weight: 0.7,
  };

  function flockPose(i: number, speed: number): number {
    const { positions, velocities, turns, airtime } = flock;
    const at = i * 3;
    const t = airtime[i];
    pose.x = positions[at];
    pose.y = positions[at + 1];
    pose.z = positions[at + 2];
    // Half the pace of the wave: they cross the frame, yet clearly travel along the coast.
    const forward = Math.max(speed * 0.5 + velocities[at], 2.5);
    orient(forward, velocities[at + 1], velocities[at + 2], turns[i] * 0.05, pose);
    // Hard strokes to leave the water, then relaxed ones cut by short glides.
    const hurry = smoothstep(2.4, 0.6, t);
    const rest = smoothstep(0.55, 0.95, Math.sin(t * 1.35 + i * 2.4)) * smoothstep(2.5, 3.5, t);
    const effort = Math.max(1.1 * hurry, 0.82 * (1 - rest));
    beatWings('tern', t * (18.5 + (i % 5) * 0.7) + 2.5 * hurry + i, effort, pose);
    return TERN_SCALE * smoothstep(0, 0.25, t);
  }

  return {
    meshes: [large.mesh, small.mesh],

    play() {
      if (!flock.active) flock.takeOff();
    },

    update({ time, dt, speed, travel }) {
      large.reset();
      small.reset();
      for (const glider of frigatebirds) {
        glide(glider, time, pose);
        large.add(pose, 1.55);
      }
      for (const glider of terns) {
        glide(glider, time, pose);
        small.add(pose, TERN_SCALE);
      }
      if (!flock.active) return;
      flock.step(dt, speed);
      for (let i = 0; i < flock.size; i++) {
        const since = flock.airtime[i];
        if (since < 0) continue;
        if (since < dt) {
          drops.x = flock.positions[i * 3] + travel;
          drops.z = flock.positions[i * 3 + 2];
          drops.spin = i;
          spray.emit(drops);
        }
        const scale = flockPose(i, speed);
        small.add(pose, scale);
      }
    },
  };
}
