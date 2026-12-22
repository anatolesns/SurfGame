import { Matrix4, type Quaternion, Vector3 } from 'three';
import type { Influences } from '@src/surfer/body/skinWeights';
import type { Frame } from '@src/surfer/body/field';
import { shareJoints } from '@src/surfer/motion/puppet';
import { BONE, type Proportions, RIGHT } from '@src/surfer/skeleton';

// Garments are painted like sewing patterns: a front and a back panel, in meters, X toward the left
// arm and Y up, the limbs unrolled around their axes. The standing body is the reference.
export type PanelSide = 'front' | 'back';

export interface PanelPoint {
  x: number;
  y: number;
}

// Half of the unrolled girth of each part.
export const PANEL = { torso: 0.198, leg: 0.126, arm: 0.075, legCenter: 0.142, armAngle: 0.72 };

const ARM_BONES = new Set<number>([
  BONE.shoulder,
  BONE.upperArm,
  BONE.elbow,
  BONE.forearm,
  BONE.twist,
  BONE.hand,
  BONE.fingers,
  BONE.fingertips,
  BONE.thumb,
]);
const LEG_BONES = new Set<number>([BONE.hip, BONE.thigh, BONE.knee, BONE.shin, BONE.foot]);

function share({ bones, weights }: Influences, group: ReadonlySet<number>): number {
  return bones.reduce((sum, bone, i) => {
    const left = bone >= BONE.clavicle + RIGHT && bone < BONE.hair ? bone - RIGHT : bone;
    return sum + (group.has(left) ? weights[i] : 0);
  }, 0);
}

// Moves a point of the bind pose to where it would be in another pose.
export function createReposer(bind: readonly Frame[], target: readonly Frame[]) {
  const turns = bind.map(({ rotation }, i) =>
    target[i].rotation.clone().multiply(rotation.clone().invert()),
  );
  const positions = target.map(({ position }) => position.clone());
  shareJoints(turns, positions);
  const one = new Vector3(1, 1, 1);
  const matrices = turns.map((turn: Quaternion, i) => {
    const { x, y, z } = bind[i].position;
    return new Matrix4()
      .compose(positions[i], turn, one)
      .multiply(new Matrix4().makeTranslation(-x, -y, -z));
  });
  const moved = new Vector3();
  return (point: Vector3, { bones, weights }: Influences, out: Vector3): Vector3 => {
    out.set(0, 0, 0);
    bones.forEach((bone, i) => {
      if (weights[i] > 0)
        out.addScaledVector(moved.copy(point).applyMatrix4(matrices[bone]), weights[i]);
    });
    return out;
  };
}

// `point` is in the standing pose, given by `standing`.
export function createFlattener(p: Proportions, standing: readonly Frame[]) {
  const shoulder = standing[BONE.upperArm].position;
  const down = new Vector3(0, -1, 0).applyQuaternion(standing[BONE.upperArm].rotation);
  const armDown = { x: Math.sin(PANEL.armAngle), y: -Math.cos(PANEL.armAngle) };

  // Signed depth of a point: positive on the front of the part it belongs to.
  function depth(point: Vector3, influences: Influences): number {
    const arm = share(influences, ARM_BONES);
    const leg = share(influences, LEG_BONES);
    const middle =
      arm * shoulder.z + leg * standing[BONE.thigh].position.z + (1 - arm - leg) * -0.005;
    return point.z - middle;
  }

  function flatten(point: Vector3, influences: Influences, side: PanelSide): PanelPoint {
    const facing = side === 'front' ? 1 : -1;
    const sign = point.x < 0 ? -1 : 1;
    const x = Math.abs(point.x);
    const z = depth(point, influences) * facing;
    const arm = share(influences, ARM_BONES);
    const leg = share(influences, LEG_BONES);
    const quarter = Math.PI / 2;

    const around = Math.atan2(x / 0.15, z / 0.1);
    const torso = { x: (around / quarter) * PANEL.torso, y: point.y };
    const aroundLeg = Math.atan2(x - p.hip[0], z);
    const legs = { x: PANEL.legCenter + (aroundLeg / quarter) * PANEL.leg, y: point.y };
    const dx = x - shoulder.x;
    const dy = point.y - shoulder.y;
    const along = dx * down.x + dy * down.y;
    const across = Math.atan2(dx * -down.y + dy * down.x, z);
    const unrolled = (across / quarter) * PANEL.arm;
    const arms = {
      x: PANEL.torso + armDown.x * along - armDown.y * unrolled,
      y: shoulder.y + armDown.y * along + armDown.x * unrolled,
    };
    const rest = 1 - arm - leg;
    return {
      x: sign * (torso.x * rest + legs.x * leg + arms.x * arm),
      y: torso.y * rest + legs.y * leg + arms.y * arm,
    };
  }

  return { depth, flatten };
}
