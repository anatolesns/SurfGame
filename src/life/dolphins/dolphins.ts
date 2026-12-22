import {
  DynamicDrawUsage,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Vector3,
} from 'three';
import { createRandom, randomBetween } from '@src/core/random';
import { dolphinGeometry } from '@src/life/dolphins/anatomy';
import {
  endHeight,
  type Leap,
  type LeapPose,
  planLeaps,
  POD_SIZE,
  poseLeap,
  poseSwim,
  SUBMERGED,
  SWIM_DURATION,
} from '@src/life/dolphins/choreography';
import { createDolphinMaterial } from '@src/life/dolphins/skin';
import { createDolphinSplash } from '@src/life/dolphins/splash';
import { type Spray } from '@src/life/effects/spray';
import { type LifeFrame, type WaterHeight } from '@src/life/frame';
import { type LifeUniforms } from '@src/life/uniforms';

export interface Dolphins {
  readonly mesh: InstancedMesh;
  play(): void;
  update(frame: LifeFrame): void;
}

const LENGTH = 4.1;
// Two distant fins may still be there when the show starts.
const CAPACITY = POD_SIZE + 2;
const DRIP_INTERVAL = 0.03;

export function createDolphins(
  uniforms: LifeUniforms,
  spray: Spray,
  waterHeight: WaterHeight,
): Dolphins {
  const geometry = dolphinGeometry();
  const flex = new InstancedBufferAttribute(new Float32Array(CAPACITY * 2), 2);
  flex.setUsage(DynamicDrawUsage);
  geometry.setAttribute('flex', flex);
  const mesh = new InstancedMesh(geometry, createDolphinMaterial(uniforms), CAPACITY);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;

  const splash = createDolphinSplash(spray);
  const matrix = new Matrix4();
  const scale = new Vector3().setScalar(LENGTH);
  const rotation = new Euler(0, 0, 0, 'YZX');
  const pose: LeapPose = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, arch: 0, tail: 0 };
  const random = createRandom(9);
  let seed = 11;
  let clock = 0;
  let leaps: Leap[] = [];
  let dripDebt = 0;
  // Seconds since the last distant swim began, negative while waiting for it.
  let swim = -13;
  // Splashes already thrown by each leap.
  const stages = new Uint8Array(POD_SIZE * 2);

  // Beak out, tail out, beak in, body in, tail in.
  function splashes(index: number, leap: Leap, k: number, { travel, speed }: LifeFrame): void {
    const beak = endHeight(pose, LENGTH, 1);
    const forward = speed + leap.advance;
    const half = Math.cos(pose.pitch) * LENGTH * 0.5;
    const ahead = half * Math.cos(leap.yaw);
    const aside = -half * Math.sin(leap.yaw);
    const at = travel + pose.x;
    if (stages[index] === 0 && beak > 0) {
      splash.burst(at + ahead, pose.z + aside, 0.35, forward);
      stages[index]++;
    }
    if (stages[index] === 1 && k > 0.14) {
      splash.burst(at - ahead, pose.z - aside, 0.5, forward);
      stages[index]++;
    }
    if (stages[index] === 2 && k > 0.5 && beak < 0) {
      splash.burst(at + ahead, pose.z + aside, 0.45, forward);
      stages[index]++;
    }
    if (stages[index] === 3 && k > 1) {
      splash.burst(at, pose.z, 1, forward);
      stages[index]++;
    }
    if (stages[index] === 4 && k > 1.14) {
      splash.burst(at - ahead, pose.z - aside, 0.4, forward);
      stages[index]++;
    }
  }

  function show(yaw: number): void {
    rotation.set(pose.roll, yaw, pose.pitch);
    matrix.makeRotationFromEuler(rotation).scale(scale);
    matrix.setPosition(pose.x, pose.y + waterHeight(pose.x, pose.z), pose.z);
    mesh.setMatrixAt(mesh.count, matrix);
    flex.setXY(mesh.count, pose.arch, pose.tail);
    mesh.count++;
  }

  function showSwimmers(dt: number): void {
    const before = swim;
    swim += dt;
    // Never while the pod is leaping.
    if (before < 0 && swim >= 0 && leaps.length > 0) swim = -randomBetween(random, 8, 14);
    if (swim > SWIM_DURATION + 1) swim = -randomBetween(random, 24, 44);
    for (let i = 0; i < 2; i++) {
      const t = swim - i * 0.75;
      if (t < 0 || t > SWIM_DURATION) continue;
      poseSwim(t, pose);
      pose.x -= i * 1.6;
      pose.z -= i * 2.3;
      show(-0.35);
    }
  }

  return {
    mesh,

    play() {
      if (leaps.length > 0) return;
      leaps = planLeaps(seed++);
      stages.fill(0);
      clock = 0;
    },

    update(frame) {
      clock += frame.dt;
      dripDebt += frame.dt;
      const drips = dripDebt > DRIP_INTERVAL;
      if (drips) dripDebt %= DRIP_INTERVAL;
      mesh.count = 0;
      let over = true;
      for (let i = 0; i < leaps.length; i++) {
        const leap = leaps[i];
        const k = (clock - leap.start) / leap.duration;
        if (k < 1 + SUBMERGED) over = false;
        if (k < -SUBMERGED || k > 1 + SUBMERGED) continue;
        poseLeap(leap, k, pose);
        splashes(i, leap, k, frame);
        const tail = endHeight(pose, LENGTH, -1);
        if (drips && k < 0.85 && tail > 0.15) {
          const back = Math.cos(pose.pitch) * LENGTH * 0.46;
          splash.drip(
            frame.travel + pose.x - back * Math.cos(leap.yaw),
            tail,
            pose.z + back * Math.sin(leap.yaw),
            frame.speed + leap.advance,
          );
        }
        show(leap.yaw);
      }
      if (over && leaps.length > 0) leaps = [];
      showSwimmers(frame.dt);
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) return;
      mesh.instanceMatrix.needsUpdate = true;
      flex.needsUpdate = true;
    },
  };
}
