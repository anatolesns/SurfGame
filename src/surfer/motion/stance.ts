import { Quaternion, Vector3 } from 'three';
import { lerp } from '@src/core/math';

// Everything here is in the axes of the rig: +X nose, +Y deck normal, +Z right rail.
export interface ArmStance {
  // Directions of the upper arm and of the forearm of a free arm.
  upper: Vector3;
  fore: Vector3;
  // Direction faced by the palm.
  palm: Vector3;
  // -1 flat hand, 0 relaxed, 1 closed.
  grip: number;
  // 0 hand in line with the forearm, 1 bent back flat against what the palm faces.
  wrist: number;
  // Wrist position to hold, and how firmly: 0 free arm, 1 exactly on target.
  target: Vector3;
  hold: number;
  // Direction of the point of the elbow.
  elbow: Vector3;
}

export interface LegStance {
  ankle: Vector3;
  foot: Quaternion;
  // Direction the knee bends toward.
  knee: Vector3;
}

type Pair<T> = [left: T, right: T];

export interface Stance {
  pelvis: Vector3;
  hips: Quaternion;
  chest: Quaternion;
  head: Quaternion;
  arms: Pair<ArmStance>;
  legs: Pair<LegStance>;
}

const RADIANS = Math.PI / 180;
const Y_AXIS = new Vector3(0, 1, 0);
const pitchTurn = new Quaternion();
const X_AXIS = new Vector3(1, 0, 0);
const Z_AXIS = new Vector3(0, 0, 1);

// Orientation of a body part, in degrees. yaw 0 faces the wave (+Z) and 90 the nose,
// pitch bends forward, roll tips toward the right shoulder.
export function face(out: Quaternion, yaw: number, pitch: number, roll = 0): Quaternion {
  out.setFromAxisAngle(Y_AXIS, yaw * RADIANS);
  out.multiply(pitchTurn.setFromAxisAngle(X_AXIS, pitch * RADIANS));
  return out.multiply(pitchTurn.setFromAxisAngle(Z_AXIS, roll * RADIANS));
}

export function createStance(): Stance {
  const arm = (): ArmStance => ({
    upper: new Vector3(0, -1, 0),
    fore: new Vector3(0, -1, 0),
    palm: new Vector3(0, -1, 0),
    grip: 0,
    wrist: 0,
    target: new Vector3(),
    hold: 0,
    elbow: new Vector3(0, -1, 0),
  });
  const leg = (): LegStance => ({
    ankle: new Vector3(),
    foot: new Quaternion(),
    knee: new Vector3(0, 0, 1),
  });
  return {
    pelvis: new Vector3(),
    hips: new Quaternion(),
    chest: new Quaternion(),
    head: new Quaternion(),
    arms: [arm(), arm()],
    legs: [leg(), leg()],
  };
}

export function blendDirection(from: Vector3, to: Vector3, k: number): void {
  from.lerp(to, k);
  if (from.lengthSq() < 1e-6) from.copy(to);
  from.normalize();
}

// Moves `from` toward `to`.
export function blendStance(from: Stance, to: Stance, k: number): void {
  if (k <= 0) return;
  from.pelvis.lerp(to.pelvis, k);
  from.hips.slerp(to.hips, k);
  from.chest.slerp(to.chest, k);
  from.head.slerp(to.head, k);
  from.arms.forEach((arm, i) => {
    const next = to.arms[i];
    blendDirection(arm.upper, next.upper, k);
    blendDirection(arm.fore, next.fore, k);
    blendDirection(arm.palm, next.palm, k);
    blendDirection(arm.elbow, next.elbow, k);
    arm.grip = lerp(arm.grip, next.grip, k);
    arm.wrist = lerp(arm.wrist, next.wrist, k);
    // A free arm has no meaningful target: only the holding side counts.
    const kept = arm.hold * (1 - k);
    const gained = next.hold * k;
    if (gained > 0) arm.target.lerp(next.target, gained / (kept + gained));
    arm.hold = kept + gained;
  });
  from.legs.forEach((leg, i) => {
    const next = to.legs[i];
    leg.ankle.lerp(next.ankle, k);
    leg.foot.slerp(next.foot, k);
    blendDirection(leg.knee, next.knee, k);
  });
}

export function copyStance(from: Stance, to: Stance): void {
  blendStance(to, from, 1);
  to.arms.forEach((arm, i) => {
    arm.hold = from.arms[i].hold;
    arm.target.copy(from.arms[i].target);
  });
}
