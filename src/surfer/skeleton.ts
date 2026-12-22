import { Quaternion, Vector3 } from 'three';
import type { Frame, Triple } from './body/field';
import type { SurferLook } from './types';

// Bones of the center line and of the left side. The right side repeats the left one RIGHT further.
// Every limb bone is drawn as if hanging: -Y along the bone, +Z front, +X toward the left of the body.
// `shoulder`, `elbow`, `hip` and `knee` share the bend of a joint between two neighbours,
// `twist` follows the forearm but turns with the hand.
export const BONE = {
  pelvis: 0,
  spineA: 1,
  spineB: 2,
  chest: 3,
  neck: 4,
  head: 5,
  clavicle: 6,
  shoulder: 7,
  upperArm: 8,
  elbow: 9,
  forearm: 10,
  twist: 11,
  hand: 12,
  fingers: 13,
  fingertips: 14,
  thumb: 15,
  hip: 16,
  thigh: 17,
  knee: 18,
  shin: 19,
  foot: 20,
  hair: 38,
  tail: 39,
} as const;

export const RIGHT = 16;
export const TAIL_BONES = 5;
export const BONE_COUNT = BONE.tail + TAIL_BONES;

// Joints of the standing body, left side for the paired ones, and limb lengths. Meters.
export interface Proportions {
  pelvis: Triple;
  spineA: Triple;
  spineB: Triple;
  chest: Triple;
  neck: Triple;
  head: Triple;
  // Center of the head, at eye level.
  skull: Triple;
  clavicle: Triple;
  shoulder: Triple;
  hip: Triple;
  upperArm: number;
  forearm: number;
  thigh: number;
  shin: number;
  // Height of the ankle joint above the sole.
  ankle: number;
}

export const PROPORTIONS: Record<SurferLook, Proportions> = {
  teiki: {
    pelvis: [0, 0.935, 0],
    spineA: [0, 1.01, -0.024],
    spineB: [0, 1.12, -0.03],
    chest: [0, 1.25, -0.035],
    neck: [0, 1.455, -0.036],
    head: [0, 1.57, -0.012],
    skull: [0, 1.648, 0.008],
    clavicle: [0.025, 1.435, 0.015],
    shoulder: [0.182, 1.413, -0.022],
    hip: [0.09, 0.925, 0],
    upperArm: 0.292,
    forearm: 0.254,
    thigh: 0.436,
    shin: 0.41,
    ankle: 0.079,
  },
  maeva: {
    pelvis: [0, 0.915, 0],
    spineA: [0, 0.985, -0.022],
    spineB: [0, 1.09, -0.027],
    chest: [0, 1.21, -0.03],
    neck: [0, 1.4, -0.034],
    head: [0, 1.512, -0.012],
    skull: [0, 1.587, 0.006],
    clavicle: [0.022, 1.38, 0.012],
    shoulder: [0.155, 1.362, -0.02],
    hip: [0.088, 0.9, 0],
    upperArm: 0.276,
    forearm: 0.24,
    thigh: 0.424,
    shin: 0.402,
    ankle: 0.074,
  },
};

// Joint angles in degrees of the pose the body is modeled in.
export interface BindAngles {
  armSpread: number;
  armForward: number;
  elbow: number;
  thighSpread: number;
  thighForward: number;
  thighTurn: number;
  knee: number;
  ankle: number;
}

// Halfway to a surf stance, so that skinning never has to bend a joint very far.
const ATHLETIC: BindAngles = {
  armSpread: 52,
  armForward: 14,
  elbow: 38,
  thighSpread: 24,
  thighForward: 42,
  thighTurn: 14,
  knee: 62,
  ankle: 14,
};

// Reference for painting garments: limbs straight and apart.
export const STANDING: BindAngles = {
  armSpread: 41,
  armForward: 0,
  elbow: 0,
  thighSpread: 4,
  thighForward: 0,
  thighTurn: 0,
  knee: 0,
  ankle: 0,
};

// Length of each piece of the ponytail.
export const TAIL_STEP = 0.086;

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

export function turn(axis: Vector3, degrees: number): Quaternion {
  return new Quaternion().setFromAxisAngle(axis, (degrees * Math.PI) / 180);
}

function child(parent: Frame, offset: Vector3, rotation: Quaternion): Frame {
  return {
    position: offset.clone().applyQuaternion(parent.rotation).add(parent.position),
    rotation: parent.rotation.clone().multiply(rotation),
  };
}

function between(a: Frame, b: Frame): Frame {
  return { position: b.position.clone(), rotation: a.rotation.clone().slerp(b.rotation, 0.5) };
}

function mirrorFrame({ position, rotation }: Frame): Frame {
  return {
    position: new Vector3(-position.x, position.y, position.z),
    rotation: new Quaternion(rotation.x, -rotation.y, -rotation.z, rotation.w),
  };
}

export function bindPose(p: Proportions, angles: BindAngles = ATHLETIC): Frame[] {
  const still = new Quaternion();
  const joint = (position: Triple): Frame => ({
    position: new Vector3(...position),
    rotation: still.clone(),
  });
  const down = (length: number) => new Vector3(0, -length, 0);

  const upperArm: Frame = {
    position: new Vector3(...p.shoulder),
    rotation: turn(Z_AXIS, angles.armSpread).multiply(turn(X_AXIS, -angles.armForward)),
  };
  const forearm = child(upperArm, down(p.upperArm), turn(X_AXIS, -angles.elbow));
  const hand = child(forearm, down(p.forearm), still);
  const thigh: Frame = {
    position: new Vector3(...p.hip),
    rotation: turn(Z_AXIS, angles.thighSpread)
      .multiply(turn(X_AXIS, -angles.thighForward))
      .multiply(turn(Y_AXIS, angles.thighTurn)),
  };
  const shin = child(thigh, down(p.thigh), turn(X_AXIS, angles.knee));
  const foot = child(shin, down(p.shin), turn(X_AXIS, -angles.ankle));
  const pelvis = joint(p.pelvis);
  const chest = joint(p.chest);

  const left = [
    joint(p.clavicle),
    { position: upperArm.position.clone(), rotation: still.clone().slerp(upperArm.rotation, 0.5) },
    upperArm,
    between(upperArm, forearm),
    forearm,
    forearm,
    hand,
    child(hand, new Vector3(0, -0.09, 0), still),
    child(hand, new Vector3(0, -0.128, 0), still),
    child(hand, new Vector3(0, -0.03, 0.022), still),
    { position: thigh.position.clone(), rotation: still.clone().slerp(thigh.rotation, 0.5) },
    thigh,
    between(thigh, shin),
    shin,
    foot,
  ];
  const skull = joint(p.skull);
  const tail: Frame[] = [];
  // Attached behind the crown, then falling. Angles from the vertical, in degrees.
  const end = skull.position.clone().add(new Vector3(0, 0.05, -0.108));
  for (const angle of [62, 34, 16, 8, 4]) {
    const rotation = turn(X_AXIS, angle);
    tail.push({ position: end.clone(), rotation });
    end.add(down(TAIL_STEP).applyQuaternion(rotation));
  }
  // One free slot keeps both sides the same size.
  const side = [...left, foot];
  return [
    pelvis,
    joint(p.spineA),
    joint(p.spineB),
    chest,
    joint(p.neck),
    joint(p.head),
    ...side,
    ...side.map(mirrorFrame),
    skull,
    ...tail,
  ];
}
