import { type Bone, Quaternion, type Vector3 } from 'three';
import type { Frame } from '@src/surfer/body/field';
import { BONE, RIGHT } from '@src/surfer/skeleton';

// [helper, bone before the joint, bone after it] for the left side.
const JOINTS = [
  [BONE.shoulder, BONE.clavicle, BONE.upperArm],
  [BONE.elbow, BONE.upperArm, BONE.forearm],
  [BONE.hip, BONE.pelvis, BONE.thigh],
  [BONE.knee, BONE.thigh, BONE.shin],
] as const;

// Helper bones take half of the turn of a joint, which keeps its volume when it bends.
export function shareJoints(turns: readonly Quaternion[], positions: readonly Vector3[]): void {
  for (const shift of [0, RIGHT]) {
    for (const [helper, before, after] of JOINTS) {
      const from = before === BONE.pelvis ? before : before + shift;
      turns[helper + shift].slerpQuaternions(turns[from], turns[after + shift], 0.5);
      positions[helper + shift].copy(positions[after + shift]);
    }
  }
}

// Copies solved bones onto the skeleton, as turns since the bind pose.
export class Puppet {
  private readonly unbind: Quaternion[];
  private readonly turns: Quaternion[];
  private readonly positions: Vector3[];

  constructor(
    private readonly bones: readonly Bone[],
    bind: readonly Frame[],
  ) {
    this.unbind = bind.map(({ rotation }) => rotation.clone().invert());
    this.turns = bind.map(() => new Quaternion());
    this.positions = bones.map(({ position }) => position);
  }

  apply(solved: readonly Frame[]): void {
    solved.forEach(({ position, rotation }, i) => {
      this.turns[i].copy(rotation).multiply(this.unbind[i]);
      this.positions[i].copy(position);
    });
    shareJoints(this.turns, this.positions);
    this.turns.forEach((turn, i) => this.bones[i].quaternion.copy(turn));
  }
}
