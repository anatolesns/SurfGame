import { Quaternion, Vector3 } from 'three';
import { BONE, turn } from '@src/surfer/skeleton';
import { cone, type Frame, type Volume } from './field';
import { armVolumes, legVolumes } from './limbs';
import type { Section } from './loft';
import type { Physique } from './physique';
import { sculptor } from './sculptor';

const FACE: readonly Section[] = [
  [-0.112, 0, 0.05, 0.022, 0.022, 0.032, 0.03],
  [-0.1, 0, 0.045, 0.034, 0.034, 0.042, 0.045],
  [-0.088, 0, 0.038, 0.043, 0.043, 0.046, 0.045],
  [-0.07, 0, 0.03, 0.051, 0.051, 0.055, 0.05],
  [-0.045, 0, 0.02, 0.058, 0.058, 0.064, 0.05],
  [-0.02, 0, 0.012, 0.0635, 0.0635, 0.071, 0.05],
  [0, 0, 0.01, 0.065, 0.065, 0.074, 0.05],
  [0.02, 0, 0.01, 0.0655, 0.0655, 0.079, 0.05],
  [0.045, 0, 0.01, 0.064, 0.064, 0.079, 0.05],
  [0.07, 0, 0.005, 0.058, 0.058, 0.074, 0.05],
];

const TORSO: readonly Section[] = [
  [0.865, 0, -0.014, 0.1, 0.1, 0.058, 0.064],
  [0.89, 0, -0.012, 0.138, 0.138, 0.076, 0.086],
  [0.94, 0, -0.008, 0.151, 0.151, 0.085, 0.094],
  [1.0, 0, -0.004, 0.145, 0.145, 0.086, 0.086],
  [1.06, 0, 0, 0.133, 0.133, 0.081, 0.076],
  [1.11, 0, 0.002, 0.129, 0.129, 0.081, 0.075],
  [1.17, 0, 0, 0.137, 0.137, 0.09, 0.085],
  [1.24, 0, -0.003, 0.15, 0.15, 0.1, 0.1],
  [1.31, 0, -0.01, 0.157, 0.157, 0.102, 0.106],
  [1.37, 0, -0.018, 0.152, 0.152, 0.088, 0.1],
  [1.42, 0, -0.027, 0.122, 0.122, 0.066, 0.08],
  [1.46, 0, -0.032, 0.07, 0.07, 0.05, 0.06],
];

const ORIGIN: Frame = { position: new Vector3(), rotation: new Quaternion() };
const X_AXIS = new Vector3(1, 0, 0);
const Z_AXIS = new Vector3(0, 0, 1);

function core(): Volume[] {
  const body = sculptor(ORIGIN);
  return [
    body.loft(TORSO, { blend: 0.03, square: 0.3, caps: [0.025, 0.03] }),
    body.limb([0, 1.42, -0.04], [0, 1.575, -0.008], [0.06, 0.0555], 0.05),
  ];
}

function torsoSide(frames: readonly Frame[]): Volume[] {
  const body = sculptor(ORIGIN);
  const arm = sculptor(frames[BONE.upperArm]);
  return [
    // shoulder girdle, trapezius, clavicle
    body.limb([0.05, 1.385, -0.034], [0.165, 1.4, -0.026], [0.06, 0.05], 0.05),
    body.limb([0.014, 1.492, -0.046], [0.14, 1.426, -0.04], [0.034, 0.027], 0.055),
    body.limb([0.022, 1.432, 0.022], [0.15, 1.446, -0.008], [0.009, 0.008], 0.02),
    // pectoral and its tendon
    body.ball([0.08, 1.322, 0.054], [0.086, 0.062, 0.042], 0.03, turn(Z_AXIS, 14)),
    cone(body.at([0.12, 1.335, 0.036]), arm.at([-0.012, -0.08, 0.026]), 0.036, 0.018, 0.04),
    // latissimus and its tendon
    cone(body.at([0.126, 1.3, -0.05]), body.at([0.07, 1.09, -0.05]), 0.058, 0.036, 0.06, {
      normal: Z_AXIS,
      ratio: 0.62,
    }),
    cone(body.at([0.125, 1.295, -0.05]), arm.at([-0.02, -0.07, -0.02]), 0.046, 0.018, 0.045),
    // scapula, erector spinae
    body.ball([0.092, 1.345, -0.086], [0.055, 0.078, 0.028], 0.055, turn(Z_AXIS, -14)),
    body.limb([0.031, 0.99, -0.062], [0.034, 1.3, -0.096], [0.03, 0.021], 0.045),
    // rectus abdominis, obliques
    body.ball([0.034, 1.1, 0.066], [0.037, 0.125, 0.02], 0.02, turn(X_AXIS, -2)),
    body.ball([0.1, 1.045, 0.01], [0.036, 0.06, 0.064], 0.06),
    // gluteus
    body.ball([0.072, 0.912, -0.052], [0.077, 0.078, 0.072], 0.035),
  ];
}

export const teikiPhysique: Physique = {
  features: {
    size: 1.05,
    face: FACE,
    jaw: 0.053,
    chin: 0.021,
    brow: 0.0092,
    nose: 0.001,
    lips: 0.0052,
    throat: 0.023,
  },
  hand: 1,
  core,
  torsoSide,
  arm: (frames) => armVolumes(frames, { girth: [1, 1], length: [1, 1] }),
  leg: (frames) => legVolumes(frames, { girth: [1, 1], length: [1, 1] }),
};
