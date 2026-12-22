import { Quaternion, Vector3 } from 'three';
import { lerp } from '@src/core/math';
import type { SurferPose } from '@src/surfer/types';
import type { Footing } from './feet';
import { blendDirection, face, type Stance } from './stance';

// Roll the game gives to the board at full lean, in radians.
export const FULL_ROLL = (50 * Math.PI) / 180;

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const tilt = new Quaternion();
const direction = new Vector3();

function aim(out: Vector3, x: number, y: number, z: number): void {
  out.set(x, y, z).normalize();
}

function toward(out: Vector3, x: number, y: number, z: number, k: number): void {
  if (k > 0) blendDirection(out, direction.set(x, y, z).normalize(), k);
}

// Regular stance: left foot forward, body facing the wave, head looking down the line.
export function rideStance(out: Stance, pose: SurferPose, feet: readonly [Footing, Footing]): void {
  const { lean, crouch, twist } = pose;
  const toes = Math.max(0, lean);
  const heels = Math.max(0, -lean);
  const turning = toes + heels;
  const back = Math.max(0, pose.tail);
  const forward = Math.max(0, -pose.tail);
  // The roll already brings the body down to the water: in a turn, legs push the board away.
  const fold = crouch * (1 - 0.57 * turning);
  const [frontArm, backArm] = out.arms;

  out.pelvis.set(
    -0.075 - 0.17 * back + 0.09 * forward + 0.03 * toes,
    lerp(0.865, 0.44, fold ** 0.92) - 0.035 * back - 0.03 * forward,
    lerp(-0.035, -0.115, fold) + 0.07 * toes - 0.04 * heels,
  );
  face(
    out.hips,
    28 - 16 * twist + 10 * heels - 6 * toes,
    lerp(9, 36, fold) * (1 - 0.75 * toes) + 4 * heels,
    -3 + 9 * back - 5 * forward,
  );
  face(
    out.chest,
    48 - 44 * twist + 12 * heels - 4 * toes,
    lerp(10, 56, fold) * (1 - 0.4 * toes - 0.35 * heels) + 8 * forward - 5 * back,
    -4 + 6 * back - 7 * forward + 12 * toes - 16 * heels,
  );
  face(out.head, 84 - 40 * twist + 8 * heels - 10 * toes, 5 - 8 * turning, -2);

  // The board rolls with the turn, the upper body comes back toward the vertical.
  const roll = lean * FULL_ROLL;
  out.hips.premultiply(tilt.setFromAxisAngle(X_AXIS, -0.2 * roll));
  out.chest.premultiply(tilt.setFromAxisAngle(X_AXIS, (lean > 0 ? -0.36 : -0.56) * roll));
  out.head.premultiply(tilt.setFromAxisAngle(X_AXIS, -0.62 * roll));

  // Neutral: front arm forward and low, back arm bent over the rail.
  aim(frontArm.upper, 0.72, lerp(-0.68, -0.44, crouch), lerp(-0.3, 0, crouch));
  aim(frontArm.fore, 0.92, lerp(-0.26, -0.2, crouch), lerp(0.04, 0.24, crouch));
  aim(backArm.upper, -0.62, lerp(-0.42, -0.3, crouch), 0.5);
  aim(backArm.fore, lerp(0.02, 0.1, crouch), lerp(0.24, 0.1, crouch), 0.95);
  // Weight on the tail: arms open and rise to hold the balance.
  toward(frontArm.upper, 0.8, -0.1, -0.5, 0.6 * back);
  toward(frontArm.fore, 0.86, 0.35, -0.2, 0.6 * back);
  toward(backArm.upper, -0.8, 0.1, 0.45, 0.6 * back);
  toward(backArm.fore, -0.6, 0.55, 0.55, 0.6 * back);
  // Turn toward the wave: the back hand drops to the water, the front arm rises.
  toward(frontArm.upper, 0.66, 0.36, -0.62, toes);
  toward(frontArm.fore, 0.84, 0.5, -0.12, toes);
  toward(backArm.upper, -0.5, -0.42, 0.78, toes);
  toward(backArm.fore, -0.12, -0.55, 0.85, toes);
  // Turn toward the shore: the front hand drops behind the heels, the back arm swings over.
  toward(frontArm.upper, 0.55, -0.35, -0.76, heels);
  toward(frontArm.fore, 0.4, -0.5, -0.78, heels);
  toward(backArm.upper, -0.42, 0.42, 0.78, heels);
  toward(backArm.fore, 0.1, 0.72, 0.68, heels);

  tilt.setFromAxisAngle(Y_AXIS, (-36 * twist * Math.PI) / 180);
  for (const arm of out.arms) {
    arm.upper.applyQuaternion(tilt);
    arm.fore.applyQuaternion(tilt);
    arm.grip = 0;
    arm.wrist = 0;
    arm.hold = 0;
  }
  aim(frontArm.palm, 0.1, -1, 0.15);
  aim(backArm.palm, -0.25, -0.9, 0.1);
  aim(frontArm.elbow, -0.2, -0.8, -0.5);
  aim(backArm.elbow, -0.7, -0.5, -0.4);

  // The inside hand goes down to brush the water. The place is chosen in the axes of the water,
  // below the shoulder, then brought back into the axes of the rolled board.
  const inside = lean > 0 ? backArm : frontArm;
  const reach = Math.max(0, (turning - 0.45) / 0.55);
  if (reach > 0) {
    const side = Math.sign(lean);
    const tip = Math.abs(roll);
    const across = lerp(0.5, 0.9 + 0.08 * heels, reach);
    const height = lerp(0.56, 0.16, reach);
    inside.target.set(
      lean > 0 ? -0.2 : 0.14,
      height * Math.cos(tip) + across * Math.sin(tip),
      side * (across * Math.cos(tip) - height * Math.sin(tip)),
    );
    inside.hold = reach * reach * (3 - 2 * reach) * 0.85;
    aim(inside.palm, 0.1, -0.7, side * 0.45);
  }

  out.legs.forEach((leg, i) => {
    leg.ankle.copy(feet[i].ankle);
    leg.foot.copy(feet[i].foot);
  });
  // Front knee over the toes, back knee tucked inward.
  aim(out.legs[0].knee, 0.62 + 0.2 * toes, 0.15, 0.74);
  aim(out.legs[1].knee, 0.62 - 0.1 * back + 0.2 * toes, 0.1, 0.78);
}
