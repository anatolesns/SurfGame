import { Matrix4, Quaternion, Vector3 } from 'three';
import { lerp, smoothstep } from '@src/core/math';
import { deckHeight } from '@src/surfer/board/boardShape';
import { shapeArm, shapeTorso } from './plan';
import { type ArmStance, blendStance, copyStance, createStance, type Stance } from './stance';

const X_AXIS = new Vector3(1, 0, 0);
const spin = new Quaternion();
// Toes pointed behind, soles up.
const POINTED = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(
    new Vector3(0, 0, -1),
    new Vector3(0.14, -0.99, 0),
    new Vector3(-0.99, -0.14, 0),
  ),
);

// Crawl: reach in front, pull along the rail under water, come back over it with a high elbow.
function strokeArm(arm: ArmStance, side: number, phase: number): void {
  const angle = phase * 2 * Math.PI;
  const forward = Math.cos(angle);
  const under = Math.sin(angle);
  const above = Math.max(0, -under);
  arm.hold = 1;
  arm.target.set(
    0.12 + 0.4 * forward,
    0.06 - 0.21 * Math.max(0, under) + 0.24 * above,
    side * (0.3 + 0.07 * Math.abs(under)),
  );
  arm.elbow.set(-0.25, 0.95, side * lerp(0.35, 0.6, above)).normalize();
  arm.palm.set(-0.75 * Math.max(0, under), -0.7, 0).normalize();
  arm.grip = -0.6;
  arm.wrist = 0;
}

// Lying down is facing the nose, then bending forward by 90 degrees.
function paddleStance(out: Stance, stroke: number): void {
  const sway = Math.sin(stroke * 2 * Math.PI);
  shapeTorso(out, {
    pelvis: [-0.33, deckHeight(-0.33, 0) + 0.105, 0],
    hips: [90, 85, 0],
    chest: [90, 63, 0],
    head: [90, 16, 0],
  });
  for (const [part, amount] of [
    [out.hips, 0.055],
    [out.chest, 0.14],
    [out.head, 0.04],
  ] as const) {
    part.premultiply(spin.setFromAxisAngle(X_AXIS, amount * sway));
  }
  strokeArm(out.arms[0], -1, stroke);
  strokeArm(out.arms[1], 1, stroke + 0.5);
  out.legs.forEach((leg, i) => {
    const side = i === 0 ? -1 : 1;
    const kick = 0.024 * Math.sin(stroke * 4 * Math.PI) * side;
    // Knees resting on the tail, shins out of the water.
    leg.ankle.set(-1.1, 0.348 + kick, side * 0.09);
    leg.foot.copy(POINTED);
    leg.knee.set(0.1, -1, side * 0.12).normalize();
  });
}

function pressHands(out: Stance): void {
  out.arms.forEach((arm, i) => {
    const side = i === 0 ? -1 : 1;
    const z = side * 0.165;
    arm.target.set(0.12, deckHeight(0.17, z) + 0.028, z);
    arm.hold = 1;
    arm.palm.set(0, -1, 0);
    arm.upper.set(-0.1, -1, side * 0.35).normalize();
    arm.fore.set(0.35, -0.9, 0).normalize();
    arm.elbow.set(-0.85, 0.2, side * 0.5).normalize();
    arm.grip = -1;
    arm.wrist = 1;
  });
}

// Hands flat beside the chest, arms almost straight, legs still behind.
function pressStance(out: Stance): void {
  shapeTorso(out, {
    pelvis: [-0.31, 0.31, 0],
    hips: [88, 80, 0],
    chest: [88, 62, 0],
    head: [88, 18, 0],
  });
  pressHands(out);
}

// Hips up, back flat: the room the legs need to swing under the body.
function driveStance(out: Stance): void {
  shapeTorso(out, {
    pelvis: [-0.27, 0.53, -0.03],
    hips: [62, 82, 0],
    chest: [74, 82, 0],
    head: [86, 28, 0],
  });
  pressHands(out);
}

// Feet just landed, chest over the front knee, hands leaving the deck.
function landingStance(out: Stance): void {
  shapeTorso(out, {
    pelvis: [-0.13, 0.45, -0.08],
    hips: [38, 48, 0],
    chest: [60, 70, -3],
    head: [86, 14, 0],
  });
  shapeArm(out.arms[0], {
    upper: [0.7, -0.62, -0.3],
    fore: [0.9, -0.35, 0.1],
    palm: [0.1, -1, 0],
    elbow: [-0.1, -0.5, -0.8],
    grip: -0.5,
  });
  shapeArm(out.arms[1], {
    upper: [-0.55, -0.45, 0.62],
    fore: [0.05, -0.5, 0.85],
    palm: [0, -1, 0],
    elbow: [-0.7, 0.1, 0.5],
    grip: -0.5,
  });
}

// Each foot flies from the tail to its place, the back one first.
function swingLegs(out: Stance, planted: Stance, progress: number): void {
  out.legs.forEach((leg, i) => {
    const front = i === 0;
    const side = front ? -1 : 1;
    const goal = planted.legs[i];
    const flight = front ? smoothstep(0.24, 0.6, progress) : smoothstep(0.2, 0.52, progress);
    leg.ankle.lerp(goal.ankle, flight);
    leg.ankle.y += 0.11 * Math.sin(Math.PI * flight);
    leg.ankle.z += side * 0.05 * Math.sin(Math.PI * flight);
    leg.foot.slerp(goal.foot, smoothstep(0, 0.5, flight));
    // Knees come up beside the chest before they turn toward the wave.
    leg.knee.lerp(spinKnee.set(0.8, 0.15, side * 0.45), smoothstep(0, 0.35, flight));
    leg.knee.lerp(goal.knee, smoothstep(0.55, 1, flight)).normalize();
  });
}

const spinKnee = new Vector3();
const lying = createStance();
const other = createStance();

// `standing` is the stance to reach when prone is 0; it is replaced by the stance of the pop-up.
export function popUp(standing: Stance, prone: number, stroke: number): void {
  // `prone` fades out exponentially: this gives every step its share of the time.
  const progress = 1 - Math.sqrt(Math.min(1, prone));
  paddleStance(lying, stroke);
  swingLegs(lying, standing, progress);
  const steps: readonly (readonly [start: number, end: number, shape: (out: Stance) => void])[] = [
    [0, 0.2, pressStance],
    [0.16, 0.42, driveStance],
    [0.4, 0.62, landingStance],
    [0.62, 1, (out) => copyStance(standing, out)],
  ];
  for (const [start, end, shape] of steps) {
    copyStance(lying, other);
    shape(other);
    // Legs have their own path.
    other.legs.forEach((leg, i) => {
      leg.ankle.copy(lying.legs[i].ankle);
      leg.foot.copy(lying.legs[i].foot);
      leg.knee.copy(lying.legs[i].knee);
    });
    blendStance(lying, other, smoothstep(start, end, progress));
  }
  copyStance(lying, standing);
}
