import { Quaternion, Vector3 } from 'three';
import { BONE, turn } from '@src/surfer/skeleton';
import { cone, type Frame, type Volume } from './field';
import { armVolumes, legVolumes } from './limbs';
import type { Section } from './loft';
import type { Physique } from './physique';
import { sculptor } from './sculptor';

const FACE: readonly Section[] = [
  [-0.112, 0, 0.05, 0.018, 0.018, 0.028, 0.03],
  [-0.1, 0, 0.045, 0.028, 0.028, 0.038, 0.045],
  [-0.088, 0, 0.038, 0.037, 0.037, 0.0435, 0.045],
  [-0.07, 0, 0.03, 0.0465, 0.0465, 0.0535, 0.05],
  [-0.045, 0, 0.02, 0.0558, 0.0558, 0.0635, 0.05],
  [-0.02, 0, 0.012, 0.0625, 0.0625, 0.0705, 0.05],
  [0, 0, 0.01, 0.0645, 0.0645, 0.0735, 0.05],
  [0.02, 0, 0.01, 0.0645, 0.0645, 0.0785, 0.05],
  [0.045, 0, 0.01, 0.063, 0.063, 0.079, 0.05],
  [0.07, 0, 0.005, 0.057, 0.057, 0.074, 0.05],
];

const TORSO: readonly Section[] = [
  [0.845, 0, -0.014, 0.088, 0.088, 0.053, 0.06],
  [0.875, 0, -0.012, 0.134, 0.134, 0.071, 0.084],
  [0.92, 0, -0.008, 0.153, 0.153, 0.08, 0.094],
  [0.97, 0, -0.004, 0.145, 0.145, 0.079, 0.085],
  [1.02, 0, 0, 0.123, 0.123, 0.074, 0.073],
  [1.06, 0, 0.002, 0.11, 0.11, 0.07, 0.066],
  [1.1, 0, 0.002, 0.108, 0.108, 0.071, 0.067],
  [1.15, 0, 0, 0.115, 0.115, 0.077, 0.077],
  [1.21, 0, -0.003, 0.126, 0.126, 0.083, 0.088],
  [1.27, 0, -0.01, 0.132, 0.132, 0.084, 0.093],
  [1.32, 0, -0.016, 0.128, 0.128, 0.074, 0.088],
  [1.365, 0, -0.024, 0.102, 0.102, 0.058, 0.07],
  [1.405, 0, -0.03, 0.058, 0.058, 0.043, 0.052],
];

const ORIGIN: Frame = { position: new Vector3(), rotation: new Quaternion() };
const Z_AXIS = new Vector3(0, 0, 1);

function core(): Volume[] {
  const body = sculptor(ORIGIN);
  return [
    body.loft(TORSO, { blend: 0.03, square: 0.2, caps: [0.025, 0.025] }),
    body.limb([0, 1.365, -0.038], [0, 1.517, -0.008], [0.051, 0.0465], 0.045),
  ];
}

function torsoSide(frames: readonly Frame[]): Volume[] {
  const body = sculptor(ORIGIN);
  const arm = sculptor(frames[BONE.upperArm]);
  return [
    // shoulder girdle, trapezius, clavicle
    body.limb([0.045, 1.335, -0.032], [0.14, 1.35, -0.024], [0.05, 0.041], 0.045),
    body.limb([0.012, 1.436, -0.044], [0.12, 1.374, -0.037], [0.028, 0.021], 0.05),
    body.limb([0.02, 1.378, 0.017], [0.128, 1.392, -0.007], [0.0072, 0.0065], 0.018),
    // chest, held by the suit
    body.ball([0.057, 1.222, 0.058], [0.056, 0.055, 0.043], 0.045, turn(Z_AXIS, 10)),
    cone(body.at([0.1, 1.285, 0.03]), arm.at([-0.01, -0.07, 0.021]), 0.03, 0.014, 0.035),
    // latissimus and its tendon
    cone(body.at([0.104, 1.25, -0.045]), body.at([0.06, 1.06, -0.045]), 0.046, 0.028, 0.055, {
      normal: Z_AXIS,
      ratio: 0.62,
    }),
    cone(body.at([0.105, 1.25, -0.045]), arm.at([-0.016, -0.06, -0.016]), 0.037, 0.015, 0.04),
    // scapula, erector spinae
    body.ball([0.078, 1.298, -0.077], [0.046, 0.066, 0.023], 0.05, turn(Z_AXIS, -14)),
    body.limb([0.026, 0.965, -0.058], [0.029, 1.25, -0.085], [0.024, 0.017], 0.045),
    // rectus abdominis, obliques
    body.ball([0.029, 1.062, 0.059], [0.031, 0.11, 0.016], 0.03),
    body.ball([0.088, 1.005, 0.008], [0.033, 0.056, 0.057], 0.05),
    // gluteus
    body.ball([0.073, 0.892, -0.043], [0.077, 0.086, 0.064], 0.055),
  ];
}

export const maevaPhysique: Physique = {
  features: {
    size: 0.99,
    face: FACE,
    jaw: 0.0465,
    chin: 0.0165,
    brow: 0.0072,
    nose: -0.0035,
    lips: 0.0062,
    throat: 0.013,
  },
  hand: 0.9,
  core,
  torsoSide,
  arm: (frames) => armVolumes(frames, { girth: [0.82, 0.84], length: [0.945, 0.945] }),
  leg: (frames) => legVolumes(frames, { girth: [0.96, 0.9], length: [0.972, 0.98] }),
};
