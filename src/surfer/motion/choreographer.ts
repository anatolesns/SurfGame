import { Quaternion, Vector3 } from 'three';
import { createNoise } from '@src/core/noise';
import { damp } from '@src/core/math';
import type { Proportions } from '@src/surfer/skeleton';
import type { SurferPose } from '@src/surfer/types';
import { type Footing, plantFeet } from './feet';
import { popUp } from './popup';
import { rideStance } from './riding';
import { VectorSpring } from './spring';
import { blendStance, copyStance, createStance, type Stance } from './stance';
import { airStance, claimStance, grabStance, leadSpin, tubeStance } from './tricks';
import { tumbleStance } from './tumble';

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);

interface ArmSprings {
  upper: VectorSpring;
  fore: VectorSpring;
}

// Turns the controls of the game into a living stance: mixes postures, then adds what never stops:
// balance, breath, and arms that lag behind the body.
export class Choreographer {
  readonly stance = createStance();
  // Seconds spent falling, drives the tumbling.
  fallTime = 0;
  private readonly other = createStance();
  private readonly feet: readonly [Footing, Footing];
  private readonly noise = createNoise(7);
  private readonly turn = new Quaternion();
  private readonly offset = new Vector3();
  private time = 0;
  private arms: ArmSprings[] | undefined;

  constructor(
    proportions: Proportions,
    private readonly handSize: number,
  ) {
    this.feet = plantFeet(proportions.ankle);
  }

  update(pose: SurferPose, dt: number): Stance {
    const { stance, other } = this;
    this.time += dt;
    this.fallTime = pose.fall > 0.001 ? this.fallTime + dt : damp(this.fallTime, 0, 3, dt);

    rideStance(stance, pose, this.feet);
    this.layer(pose.tube, () => tubeStance(other));
    this.layer(pose.air, () => {
      airStance(other);
      leadSpin(other, pose.twist);
    });
    this.layer(pose.grabAmount, () => {
      grabStance(other, pose.grab, this.handSize);
      leadSpin(other, 0.6 * pose.twist);
    });
    this.layer(pose.claim, () => claimStance(other));
    this.balance(pose);
    if (pose.prone > 0) popUp(stance, pose.prone, pose.stroke);
    this.layer(pose.fall, () => tumbleStance(other, this.fallTime));
    this.swingArms(dt);
    return stance;
  }

  private layer(amount: number, shape: () => void): void {
    if (amount <= 0) return;
    copyStance(this.stance, this.other);
    shape();
    blendStance(this.stance, this.other, Math.min(1, amount));
  }

  // Slow, never repeating corrections. Calmer in the tube, busier at low speed and in turns.
  private balance(pose: SurferPose): void {
    const { stance, time, noise, turn, offset } = this;
    const energy = (1 - 0.55 * pose.tube) * (1 - 0.7 * pose.grabAmount);
    const wave = (speed: number, seed: number) => noise.noise2(time * speed, seed * 11.3);
    stance.pelvis.x += 0.022 * energy * wave(0.7, 1);
    stance.pelvis.y += 0.02 * energy * wave(0.9, 2) + 0.004 * Math.sin(time * 1.9);
    stance.pelvis.z += 0.026 * energy * wave(0.8, 3);
    turn.setFromAxisAngle(X_AXIS, 0.07 * energy * wave(0.75, 4));
    stance.chest.premultiply(turn);
    stance.hips.premultiply(turn.setFromAxisAngle(X_AXIS, 0.03 * energy * wave(0.75, 5)));
    turn.setFromAxisAngle(Y_AXIS, 0.08 * energy * wave(0.5, 6));
    stance.chest.premultiply(turn);
    stance.head.premultiply(turn.setFromAxisAngle(Y_AXIS, 0.06 * wave(0.4, 7)));
    stance.arms.forEach((arm, i) => {
      const seed = 10 + i * 5;
      offset.set(wave(0.8, seed), wave(1.1, seed + 1), wave(0.9, seed + 2));
      arm.upper.addScaledVector(offset, 0.13 * energy).normalize();
      offset.set(wave(1.2, seed + 3), wave(1.4, seed + 4), wave(1.1, seed + 2));
      arm.fore.addScaledVector(offset, 0.2 * energy).normalize();
    });
  }

  private swingArms(dt: number): void {
    const { stance } = this;
    this.arms ??= stance.arms.map(({ upper, fore }) => ({
      upper: new VectorSpring(upper, 13, 0.62),
      fore: new VectorSpring(fore, 10.5, 0.5),
    }));
    this.arms.forEach((spring, i) => {
      const arm = stance.arms[i];
      spring.upper.update(arm.upper, dt, arm.upper).normalize();
      spring.fore.update(arm.fore, dt, arm.fore).normalize();
    });
  }
}
