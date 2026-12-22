import type { Quaternion } from 'three';
import { type ArmStance, face, type Stance } from './stance';

type Direction = readonly [x: number, y: number, z: number];
type Angles = readonly [yaw: number, pitch: number, roll: number];

// Drawings of a stance: positions in meters, angles in degrees as in `face`.
export interface TorsoPlan {
  pelvis: Direction;
  hips: Angles;
  chest: Angles;
  head: Angles;
}

export interface ArmPlan {
  upper: Direction;
  fore: Direction;
  palm: Direction;
  elbow: Direction;
  grip?: number;
}

export function shapeTorso(out: Stance, plan: TorsoPlan): void {
  const turn = (part: Quaternion, [yaw, pitch, roll]: Angles) => face(part, yaw, pitch, roll);
  out.pelvis.set(...plan.pelvis);
  turn(out.hips, plan.hips);
  turn(out.chest, plan.chest);
  turn(out.head, plan.head);
}

export function shapeArm(arm: ArmStance, plan: ArmPlan): void {
  arm.upper.set(...plan.upper).normalize();
  arm.fore.set(...plan.fore).normalize();
  arm.palm.set(...plan.palm).normalize();
  arm.elbow.set(...plan.elbow).normalize();
  arm.grip = plan.grip ?? 0;
  arm.wrist = 0;
  arm.hold = 0;
}
