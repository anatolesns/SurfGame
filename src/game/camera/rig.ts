import { type PerspectiveCamera } from 'three';
import { clamp, lerp, saturate } from '@src/core/math';
import { createChaseCamera } from '@src/game/camera/chase';
import { createFraming, type Framing, NARROWEST } from '@src/game/camera/framing';
import { type Shot } from '@src/game/camera/shots';
import { type RideState } from '@src/ride/state';
import { type WaveSurface } from '@src/wave/surface';

export interface CameraRig {
  // How far the camera is inside the barrel, in [0, 1].
  readonly inside: number;
  // How far a shot has taken over the chase camera, in [0, 1].
  readonly staged: number;
  // Blends to a shot in `seconds`, or back to the chase camera when undefined.
  show(shot: Shot | undefined, seconds: number): void;
  // Forgets the past, running shot included, for a cut.
  snap(state: RideState, wave: WaveSurface): void;
  update(state: RideState, wave: WaveSurface, waveSpeed: number, dt: number): void;
  shake(amount: number): void;
}

const ease = (k: number) => k * k * k * (k * (6 * k - 15) + 10);

export function applyFraming(camera: PerspectiveCamera, { place, focus, fov, roll }: Framing) {
  camera.position.copy(place);
  camera.lookAt(focus);
  camera.rotateZ(roll);
  const tall = Math.max(1, NARROWEST / camera.aspect);
  camera.fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * tall) * 180) / Math.PI;
  camera.updateProjectionMatrix();
}

export function createCameraRig(camera: PerspectiveCamera): CameraRig {
  const chase = createChaseCamera();
  const staged = createFraming();
  const mixed = createFraming();
  let shot: Shot | undefined;
  let mix = 0;
  let target = 0;
  let pace = 1;
  let trauma = 0;
  let clock = 0;

  return {
    get inside() {
      return chase.inside * (1 - mix);
    },
    get staged() {
      return mix;
    },
    show(next, seconds) {
      target = next ? 1 : 0;
      shot = next ?? shot;
      pace = 1 / Math.max(seconds, 1e-3);
      if (seconds === 0) mix = target;
    },
    snap(state, wave) {
      chase.snap(state, wave);
      mix = target = 0;
    },
    update(state, wave, waveSpeed, dt) {
      clock += dt;
      chase.follow(state, wave, waveSpeed, dt);
      mix += clamp(target - mix, -pace * dt, pace * dt);
      let framing = chase.framing;
      if (shot && mix > 0) {
        shot(state, wave, clock, staged);
        const k = ease(mix);
        mixed.place.lerpVectors(chase.framing.place, staged.place, k);
        mixed.focus.lerpVectors(chase.framing.focus, staged.focus, k);
        mixed.fov = lerp(chase.framing.fov, staged.fov, k);
        mixed.roll = lerp(chase.framing.roll, staged.roll, k);
        framing = mixed;
      }
      applyFraming(camera, framing);
      trauma = Math.max(0, trauma - dt * 1.6);
      const jolt = trauma * trauma;
      camera.position.x += Math.sin(clock * 41) * jolt * 0.12;
      camera.position.y += Math.sin(clock * 53 + 1) * jolt * 0.16;
      camera.rotateZ(Math.sin(clock * 37 + 2) * jolt * 0.03);
    },
    shake(amount) {
      trauma = saturate(trauma + amount);
    },
  };
}
