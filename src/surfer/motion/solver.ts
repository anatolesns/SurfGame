import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, saturate, smoothstep } from '@src/core/math';
import type { Frame, Triple } from '@src/surfer/body/field';
import { BONE, BONE_COUNT, type Proportions, RIGHT } from '@src/surfer/skeleton';
import { solveTwoBone, type TwoBone } from './ik';
import { type ArmStance, blendDirection, type LegStance, type Stance } from './stance';

const LEFT_SIGN = 1;
const basis = new Matrix4();
const axisX = new Vector3();
const axisY = new Vector3();
const axisZ = new Vector3();
const local = new Vector3();
const swing = new Quaternion();
const inverse = new Quaternion();

function vector([x, y, z]: Triple): Vector3 {
  return new Vector3(x, y, z);
}

// Orientation of a limb: -Y along `down`, +Z as close as possible to `front`.
export function orient(out: Quaternion, down: Vector3, front: Vector3): Quaternion {
  axisY.copy(down).negate();
  axisZ.copy(front).addScaledVector(axisY, -front.dot(axisY));
  if (axisZ.lengthSq() < 1e-8) axisZ.set(axisY.y, axisY.z, axisY.x).cross(axisY);
  axisZ.normalize();
  axisX.crossVectors(axisY, axisZ);
  return out.setFromRotationMatrix(basis.makeBasis(axisX, axisY, axisZ));
}

// Turns a stance into the position and orientation of every bone but the hair, in the axes of the rig.
export class BodySolver {
  readonly bones: Frame[] = Array.from({ length: BONE_COUNT }, () => ({
    position: new Vector3(),
    rotation: new Quaternion(),
  }));
  private readonly offsets: Record<
    'spineA' | 'spineB' | 'chest' | 'neck' | 'head' | 'clavicle' | 'shoulder' | 'hip',
    Vector3
  >;
  private readonly limb: TwoBone = { upper: new Vector3(), lower: new Vector3(), missing: 0 };
  private readonly pelvis = new Vector3();
  private readonly point = new Vector3();
  private readonly front = new Vector3();
  // Stances are drawn for legs of 84.6 cm.
  private readonly stature: number;

  constructor(
    private readonly proportions: Proportions,
    private readonly handSize: number,
  ) {
    const p = proportions;
    this.stature = (p.thigh + p.shin) / 0.846;
    const from = (a: Triple, b: Triple) => vector(b).sub(vector(a));
    this.offsets = {
      spineA: from(p.pelvis, p.spineA),
      spineB: from(p.spineA, p.spineB),
      chest: from(p.spineB, p.chest),
      neck: from(p.chest, p.neck),
      head: from(p.neck, p.head),
      clavicle: from(p.chest, p.clavicle),
      shoulder: from(p.clavicle, p.shoulder),
      hip: from(p.pelvis, p.hip),
    };
  }

  solve(stance: Stance): Frame[] {
    this.pelvis.copy(stance.pelvis);
    this.pelvis.y *= this.stature;
    // Planted feet and held hands win over the hips: move the hips until everything is in reach.
    for (let i = 0; i < 4; i++) {
      this.solveTorso(stance);
      if (this.settle(stance) < 1e-4) break;
    }
    this.solveTorso(stance);
    stance.arms.forEach((arm, i) => this.solveArm(arm, i));
    stance.legs.forEach((leg, i) => this.solveLeg(leg, i));
    return this.bones;
  }

  private child(bone: number, parent: number, offset: Vector3, side = LEFT_SIGN): Frame {
    const frame = this.bones[bone];
    const from = this.bones[parent];
    local.copy(offset);
    local.x *= side;
    frame.position.copy(local.applyQuaternion(from.rotation)).add(from.position);
    return frame;
  }

  private solveTorso(stance: Stance): void {
    const { offsets, bones } = this;
    bones[BONE.pelvis].position.copy(this.pelvis);
    bones[BONE.pelvis].rotation.copy(stance.hips);
    this.child(BONE.spineA, BONE.pelvis, offsets.spineA).rotation.slerpQuaternions(
      stance.hips,
      stance.chest,
      0.32,
    );
    this.child(BONE.spineB, BONE.spineA, offsets.spineB).rotation.slerpQuaternions(
      stance.hips,
      stance.chest,
      0.68,
    );
    this.child(BONE.chest, BONE.spineB, offsets.chest).rotation.copy(stance.chest);
    this.child(BONE.neck, BONE.chest, offsets.neck).rotation.slerpQuaternions(
      stance.chest,
      stance.head,
      0.45,
    );
    this.child(BONE.head, BONE.neck, offsets.head).rotation.copy(stance.head);
    stance.arms.forEach((arm, i) => {
      const side = i === 0 ? LEFT_SIGN : -LEFT_SIGN;
      const shift = i * RIGHT;
      const clavicle = this.child(BONE.clavicle + shift, BONE.chest, offsets.clavicle, side);
      // The shoulder blade follows the arm: up when it rises, forward when it reaches.
      inverse.copy(stance.chest).invert();
      local.copy(arm.upper).applyQuaternion(inverse);
      const lift = 0.5 * smoothstep(-0.55, 1, local.y);
      const reach = 0.26 * clamp(local.z, -0.6, 1) * (1 - Math.abs(local.y) * 0.5);
      clavicle.rotation
        .copy(stance.chest)
        .multiply(swing.setFromAxisAngle(axisY.set(0, 1, 0), -side * reach))
        .multiply(swing.setFromAxisAngle(axisZ.set(0, 0, 1), side * lift));
      this.child(BONE.upperArm + shift, BONE.clavicle + shift, offsets.shoulder, side);
    });
  }

  private settle(stance: Stance): number {
    const { thigh, shin, upperArm, forearm } = this.proportions;
    let moved = 0;
    const pull = (from: Vector3, to: Vector3, reach: number, weight: number) => {
      local.subVectors(to, from);
      const distance = local.length();
      const excess = distance - reach;
      if (excess <= 0 || weight <= 0) return;
      this.pelvis.addScaledVector(local, (excess * weight) / distance);
      moved = Math.max(moved, excess * weight);
    };
    stance.arms.forEach((arm, i) => {
      const shoulder = this.bones[BONE.upperArm + i * RIGHT].position;
      pull(shoulder, arm.target, (upperArm + forearm) * 0.985, arm.hold);
    });
    stance.legs.forEach((leg, i) => {
      const hip = this.hip(i);
      pull(hip, leg.ankle, (thigh + shin) * 0.985, 1);
    });
    return moved;
  }

  private hip(i: number): Vector3 {
    const side = i === 0 ? LEFT_SIGN : -LEFT_SIGN;
    return this.child(BONE.thigh + i * RIGHT, BONE.pelvis, this.offsets.hip, side).position;
  }

  private solveArm(arm: ArmStance, i: number): void {
    const { bones, limb, point, front } = this;
    const { upperArm, forearm } = this.proportions;
    const side = i === 0 ? LEFT_SIGN : -LEFT_SIGN;
    const shift = i * RIGHT;
    const upper = bones[BONE.upperArm + shift];
    limb.upper.copy(arm.upper);
    limb.lower.copy(arm.fore);
    if (arm.hold > 0) {
      solveTwoBone(upper.position, arm.target, upperArm, forearm, arm.elbow, limb);
      // Blend in the space of angles when free, land exactly on the target when held.
      if (arm.hold < 1) {
        blendDirection(limb.upper, arm.upper, 1 - arm.hold);
        blendDirection(limb.lower, arm.fore, 1 - arm.hold);
      }
    }
    // The elbow is a hinge: its axis is the normal of the plane of the arm.
    front.copy(limb.lower).addScaledVector(limb.upper, -limb.lower.dot(limb.upper));
    front.addScaledVector(arm.elbow, -0.08);
    orient(upper.rotation, limb.upper, front);
    const lower = bones[BONE.forearm + shift];
    lower.position.copy(upper.position).addScaledVector(limb.upper, upperArm);
    front.set(0, 0, 1).applyQuaternion(upper.rotation);
    point.set(1, 0, 0).applyQuaternion(upper.rotation);
    front.crossVectors(limb.lower, point).normalize();
    orient(lower.rotation, limb.lower, front);

    const hand = bones[BONE.hand + shift];
    hand.position.copy(lower.position).addScaledVector(limb.lower, forearm);
    // Fingers: a free wrist yields a little to the palm, a pressed hand lies flat.
    const { palm, wrist } = arm;
    point.copy(limb.lower).addScaledVector(arm.elbow, -wrist);
    point.addScaledVector(palm, -lerp(0.3, 1, wrist) * palm.dot(point)).normalize();
    // Side of the thumb, from which the forearm takes its twist within what it can do.
    local.crossVectors(palm, point).multiplyScalar(side);
    axisZ.set(0, 0, 1).applyQuaternion(lower.rotation);
    axisX.crossVectors(axisZ, local);
    const turn = clamp(Math.atan2(axisX.dot(limb.lower), axisZ.dot(local)), -1.5, 1.5);
    const twist = bones[BONE.twist + shift];
    twist.position.copy(lower.position);
    twist.rotation.setFromAxisAngle(limb.lower, turn).multiply(lower.rotation);
    hand.rotation.setFromUnitVectors(limb.lower, point).multiply(twist.rotation);
    this.solveFingers(hand, arm.grip, shift, side);
  }

  private solveFingers(hand: Frame, grip: number, shift: number, side: number): void {
    const close = saturate(grip);
    const open = saturate(-grip);
    const size = this.handSize;
    const bend = (bone: number, parent: number, x: number, y: number, z: number, angle: number) => {
      const frame = this.child(
        bone + shift,
        parent,
        this.point.set(x, y, z).multiplyScalar(size),
        side,
      );
      swing.setFromAxisAngle(axisZ.set(0, 0, 1), -side * angle);
      frame.rotation.copy(this.bones[parent].rotation).multiply(swing);
    };
    const wrist = BONE.hand + shift;
    bend(BONE.fingers, wrist, -0.002, -0.09, 0, close * 0.95 - open * 0.3);
    bend(BONE.fingertips, BONE.fingers + shift, -0.0145, -0.04, 0, close * 1.15 - open * 0.4);
    bend(BONE.thumb, wrist, -0.006, -0.02, 0.026, close * 0.55 - open * 0.12);
    hand.rotation.normalize();
  }

  private solveLeg(leg: LegStance, i: number): void {
    const { bones, limb, point, front } = this;
    const { thigh, shin } = this.proportions;
    const shift = i * RIGHT;
    const hip = this.hip(i);
    solveTwoBone(hip, leg.ankle, thigh, shin, leg.knee, limb);
    front.copy(limb.lower).addScaledVector(limb.upper, -limb.lower.dot(limb.upper)).negate();
    front.addScaledVector(leg.knee, 0.02);
    orient(bones[BONE.thigh + shift].rotation, limb.upper, front);
    point.set(1, 0, 0).applyQuaternion(bones[BONE.thigh + shift].rotation);
    front.crossVectors(limb.lower, point).normalize();
    const lower = bones[BONE.shin + shift];
    lower.position.copy(hip).addScaledVector(limb.upper, thigh);
    orient(lower.rotation, limb.lower, front);
    const foot = bones[BONE.foot + shift];
    foot.position.copy(lower.position).addScaledVector(limb.lower, shin);
    foot.rotation.copy(leg.foot);
  }
}
