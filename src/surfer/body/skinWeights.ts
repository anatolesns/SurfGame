import { Vector3 } from 'three';
import { smoothstep } from '@src/core/math';
import { BONE, BONE_COUNT, type Proportions, RIGHT } from '@src/surfer/skeleton';
import { type Frame, place } from './field';

export interface Influences {
  bones: [number, number, number, number];
  weights: [number, number, number, number];
}

const INFLUENCES = 4;

function downOf(frame: Frame): Vector3 {
  return new Vector3(0, -1, 0).applyQuaternion(frame.rotation);
}

// Distance from a point to a broken line, for telling a limb from its neighbours.
function lineDistance(point: Vector3, line: readonly Vector3[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abz = b.z - a.z;
    const dx = point.x - a.x;
    const dy = point.y - a.y;
    const dz = point.z - a.z;
    const t = Math.min(
      1,
      Math.max(0, (dx * abx + dy * aby + dz * abz) / (abx * abx + aby * aby + abz * abz)),
    );
    best = Math.min(best, Math.hypot(dx - abx * t, dy - aby * t, dz - abz * t));
  }
  return best;
}

// Weights depend on the position only, so that overlapping surfaces move together.
export function createWeigher(p: Proportions, frames: readonly Frame[], handSize: number) {
  const joint = (bone: number) => frames[bone].position;
  const shoulder = joint(BONE.upperArm);
  const elbow = joint(BONE.forearm);
  const wrist = joint(BONE.hand);
  const hip = joint(BONE.thigh);
  const knee = joint(BONE.shin);
  const ankle = joint(BONE.foot);
  const upperArm = downOf(frames[BONE.upperArm]);
  const forearm = downOf(frames[BONE.forearm]);
  const thigh = downOf(frames[BONE.thigh]);
  const shin = downOf(frames[BONE.shin]);
  const atElbow = upperArm.clone().add(forearm).normalize();
  const atKnee = thigh.clone().add(shin).normalize();
  const armLine = [shoulder, elbow, wrist, place(frames[BONE.hand], [0, -0.16, 0])];
  const legLine = [hip, knee, ankle, place(frames[BONE.foot], [0, -0.05, 0.16])];
  const handAxes = [0, 1, 2].map((axis) =>
    new Vector3().setComponent(axis, 1).applyQuaternion(frames[BONE.hand].rotation),
  );
  // Plane between head and neck: under the jaw in front, at the nape behind.
  const jawPlane = new Vector3(0, 0.9, 0.44).normalize();
  const jawPoint = new Vector3(...p.skull).add(new Vector3(0, -0.112, 0.045));

  const totals = new Float64Array(BONE_COUNT);
  const point = new Vector3();
  const offset = new Vector3();
  const along = (from: Vector3, axis: Vector3) => offset.subVectors(point, from).dot(axis);

  function weighTorso(amount: number): void {
    const { y } = point;
    const steps = [
      smoothstep(p.spineA[1] - 0.05, p.spineA[1] + 0.05, y),
      smoothstep(p.spineB[1] - 0.055, p.spineB[1] + 0.055, y),
      smoothstep(p.chest[1] - 0.06, p.chest[1] + 0.06, y),
      smoothstep(p.neck[1] - 0.035, p.neck[1] + 0.05, y - Math.abs(point.x) * 0.35),
      smoothstep(-0.022, 0.022, along(jawPoint, jawPlane)),
    ];
    const chain = [BONE.pelvis, BONE.spineA, BONE.spineB, BONE.chest, BONE.neck, BONE.head];
    chain.forEach((bone, i) => {
      const from = i === 0 ? 1 : steps[i - 1];
      const to = i === steps.length ? 0 : steps[i];
      totals[bone] += amount * Math.max(0, from - to);
    });
    const girdle =
      totals[BONE.chest] *
      smoothstep(0.03, p.shoulder[0] * 0.92, point.x) *
      smoothstep(p.shoulder[1] - 0.16, p.shoulder[1] - 0.03, y);
    totals[BONE.clavicle] += girdle;
    totals[BONE.chest] -= girdle;
  }

  function weighArm(): number {
    const u = along(shoulder, upperArm);
    const beyondElbow = along(elbow, forearm) > 0.02;
    const distance = lineDistance(point, armLine);
    const near = beyondElbow
      ? 1 - smoothstep(0.1, 0.14, distance)
      : 1 - smoothstep(0.062, 0.105, distance);
    const joined = smoothstep(-0.06, 0.035, u) * near;
    if (joined === 0) return 0;
    const carried = smoothstep(0.01, 0.12, u);
    totals[BONE.shoulder] += joined * (1 - carried);
    const limb = joined * carried;

    const bend = along(elbow, atElbow);
    const toElbow = smoothstep(-0.055, -0.002, bend);
    const toForearm = smoothstep(0.002, 0.055, bend);
    totals[BONE.upperArm] += limb * (1 - toElbow);
    totals[BONE.elbow] += limb * (toElbow - toForearm);
    const reach = along(elbow, forearm);
    const turned = smoothstep(0.03, p.forearm - 0.02, reach);
    const held = smoothstep(-0.022, 0.02, reach - p.forearm);
    totals[BONE.forearm] += limb * toForearm * (1 - turned);
    totals[BONE.twist] += limb * toForearm * turned * (1 - held);
    const hand = limb * toForearm * held;
    if (hand > 0) {
      const down = -along(wrist, handAxes[1]) / handSize;
      const side = along(wrist, handAxes[2]) / handSize;
      const thumb = smoothstep(0.04, 0.053, side) * (1 - smoothstep(0.112, 0.125, down));
      const fingers = smoothstep(0.079, 0.098, down) * (1 - thumb);
      const tips = smoothstep(0.121, 0.138, down) * fingers;
      totals[BONE.thumb] += hand * thumb;
      totals[BONE.fingertips] += hand * tips;
      totals[BONE.fingers] += hand * (fingers - tips);
      totals[BONE.hand] += hand * (1 - thumb - fingers);
    }
    return joined;
  }

  function weighLeg(): number {
    const u = along(hip, thigh);
    const distance = lineDistance(point, legLine);
    const joined =
      smoothstep(-0.05, 0.06, u) *
      (1 - smoothstep(0.115, 0.16, distance)) *
      smoothstep(0, 0.045, point.x);
    if (joined === 0) return 0;
    const carried = smoothstep(0.03, 0.15, u);
    totals[BONE.hip] += joined * (1 - carried);
    const limb = joined * carried;
    const bend = along(knee, atKnee);
    const toKnee = smoothstep(-0.07, -0.002, bend);
    const toShin = smoothstep(0.002, 0.07, bend);
    totals[BONE.thigh] += limb * (1 - toKnee);
    totals[BONE.knee] += limb * (toKnee - toShin);
    const planted = smoothstep(-0.035, 0.018, along(ankle, shin));
    totals[BONE.shin] += limb * toShin * (1 - planted);
    totals[BONE.foot] += limb * toShin * planted;
    return joined;
  }

  return (position: Vector3): Influences => {
    const right = position.x < 0;
    point.set(Math.abs(position.x), position.y, position.z);
    totals.fill(0);
    const limbs = Math.min(1, weighArm() + weighLeg());
    if (limbs < 1) weighTorso(1 - limbs);

    const bones: Influences['bones'] = [0, 0, 0, 0];
    const weights: Influences['weights'] = [0, 0, 0, 0];
    let sum = 0;
    for (let slot = 0; slot < INFLUENCES; slot++) {
      let best = 0;
      for (let bone = 1; bone < BONE_COUNT; bone++) if (totals[bone] > totals[best]) best = bone;
      const paired = right && best >= BONE.clavicle && best < BONE.clavicle + RIGHT;
      bones[slot] = paired ? best + RIGHT : best;
      weights[slot] = totals[best];
      sum += totals[best];
      totals[best] = 0;
    }
    for (let slot = 0; slot < INFLUENCES; slot++) weights[slot] /= sum;
    return { bones, weights };
  };
}
