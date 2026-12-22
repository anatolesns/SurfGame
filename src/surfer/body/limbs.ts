import { BONE } from '@src/surfer/skeleton';
import type { Frame, Volume } from './field';
import type { Section } from './loft';
import { sculptor } from './sculptor';

// Limbs drawn once, for an athletic man of 1.76 m, then fitted to each body.
export interface LimbFit {
  // Thickness of the upper and lower segments, 1 for the drawing below.
  girth: readonly [upper: number, lower: number];
  // Bone lengths divided by those of the drawing.
  length: readonly [upper: number, lower: number];
}

const UPPER_ARM: readonly Section[] = [
  [0, 0, 0, 0.044, 0.036, 0.045, 0.045],
  [0.06, 0.002, 0, 0.046, 0.04, 0.05, 0.05],
  [0.12, 0, 0, 0.042, 0.04, 0.05, 0.052],
  [0.18, 0, 0, 0.039, 0.04, 0.05, 0.05],
  [0.24, 0, 0, 0.038, 0.039, 0.044, 0.043],
  [0.292, 0, 0, 0.038, 0.039, 0.034, 0.034],
];

const FOREARM: readonly Section[] = [
  [0, 0, 0, 0.038, 0.038, 0.036, 0.034],
  [0.04, 0.002, 0.002, 0.043, 0.041, 0.045, 0.041],
  [0.08, 0.002, 0.003, 0.041, 0.039, 0.047, 0.041],
  [0.13, 0, 0.002, 0.035, 0.034, 0.042, 0.036],
  [0.18, 0, 0, 0.027, 0.027, 0.034, 0.031],
  [0.225, 0, 0, 0.0215, 0.022, 0.029, 0.028],
  [0.254, 0, 0, 0.02, 0.021, 0.0285, 0.0275],
];

const THIGH: readonly Section[] = [
  [0, 0, -0.006, 0.075, 0.07, 0.075, 0.085],
  [0.08, 0, -0.002, 0.081, 0.08, 0.084, 0.088],
  [0.17, 0, 0, 0.078, 0.077, 0.086, 0.08],
  [0.26, 0, 0, 0.069, 0.066, 0.08, 0.069],
  [0.34, 0, 0, 0.057, 0.057, 0.067, 0.056],
  [0.4, 0, 0, 0.048, 0.05, 0.054, 0.047],
  [0.436, 0, 0, 0.043, 0.046, 0.043, 0.041],
];

const SHIN: readonly Section[] = [
  [0, 0, 0, 0.042, 0.045, 0.04, 0.042],
  [0.04, 0, 0, 0.047, 0.049, 0.044, 0.053],
  [0.1, 0, 0, 0.051, 0.054, 0.044, 0.072],
  [0.16, 0, 0, 0.048, 0.051, 0.042, 0.071],
  [0.23, 0, 0, 0.04, 0.042, 0.039, 0.057],
  [0.3, 0, 0, 0.031, 0.033, 0.035, 0.045],
  [0.36, 0, 0, 0.0275, 0.029, 0.031, 0.041],
  [0.41, 0, 0, 0.03, 0.032, 0.032, 0.043],
];

export function armVolumes(frames: readonly Frame[], { girth, length }: LimbFit): Volume[] {
  const upper = sculptor(frames[BONE.upperArm], girth[0], length[0]);
  const lower = sculptor(frames[BONE.forearm], girth[1], length[1]);
  const elbow = sculptor(frames[BONE.elbow], girth[1]);
  return [
    upper.loft(UPPER_ARM, { blend: 0.045, down: true }),
    // deltoid, biceps, triceps
    upper.ball([0.014, -0.032, 0], [0.05, 0.094, 0.057], 0.03),
    upper.ball([-0.002, -0.165, 0.022], [0.034, 0.085, 0.036], 0.02),
    upper.ball([0.004, -0.135, -0.024], [0.038, 0.095, 0.034], 0.02),
    lower.loft(FOREARM, { blend: 0.03, down: true, caps: [0.02, 0.03] }),
    // brachioradialis, point of the elbow
    lower.ball([0.014, -0.045, 0.02], [0.027, 0.085, 0.028], 0.025),
    elbow.ball([0, 0, -0.024], [0.018, 0.022, 0.017], 0.025),
  ];
}

export function legVolumes(frames: readonly Frame[], { girth, length }: LimbFit): Volume[] {
  const upper = sculptor(frames[BONE.thigh], girth[0], length[0]);
  const lower = sculptor(frames[BONE.shin], girth[1], length[1]);
  const knee = sculptor(frames[BONE.knee], girth[1]);
  const ankle = sculptor(frames[BONE.foot], girth[1]);
  return [
    upper.loft(THIGH, { blend: 0.05, down: true, square: 0.15, caps: [0.05, 0.03] }),
    // quadriceps
    upper.ball([0.004, -0.2, 0.046], [0.046, 0.15, 0.04], 0.03),
    upper.ball([0.034, -0.25, 0.018], [0.04, 0.13, 0.05], 0.03),
    upper.ball([-0.03, -0.355, 0.03], [0.027, 0.055, 0.03], 0.025),
    // hamstrings
    upper.ball([0.022, -0.24, -0.032], [0.034, 0.15, 0.036], 0.03),
    upper.ball([-0.022, -0.25, -0.03], [0.033, 0.14, 0.036], 0.03),
    lower.loft(SHIN, { blend: 0.035, down: true, caps: [0.03, 0.03] }),
    // calf
    lower.ball([-0.02, -0.12, -0.04], [0.032, 0.085, 0.036], 0.02),
    lower.ball([0.02, -0.105, -0.038], [0.029, 0.078, 0.034], 0.02),
    // patella, ankle bones
    knee.ball([0, 0, 0.03], [0.03, 0.036, 0.023], 0.03),
    ankle.ball([0.028, -0.004, -0.004], [0.011, 0.016, 0.014], 0.02),
    ankle.ball([-0.029, 0.004, 0.002], [0.011, 0.016, 0.015], 0.02),
  ];
}
