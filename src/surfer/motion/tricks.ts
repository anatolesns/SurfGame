import { Quaternion, Vector3 } from 'three';
import { railPoint } from '@src/surfer/board/boardShape';
import type { Grab } from '@src/surfer/types';
import { type ArmPlan, shapeArm, shapeTorso, type TorsoPlan } from './plan';
import type { Stance } from './stance';

const Y_AXIS = new Vector3(0, 1, 0);
const lead = new Quaternion();

// Every stance below keeps the feet of the one it is given.

// Folded over the front knee, front arm aiming at the exit, back hand trailing in the wall.
export function tubeStance(out: Stance): void {
  shapeTorso(out, {
    pelvis: [-0.12, 0.425, -0.085],
    hips: [44, 46, -4],
    chest: [72, 70, -5],
    head: [87, 2, -2],
  });
  shapeArm(out.arms[0], {
    upper: [0.92, -0.26, -0.12],
    fore: [0.97, 0.16, 0.08],
    palm: [0, -1, 0.1],
    elbow: [-0.1, -0.7, -0.6],
    grip: -0.5,
  });
  shapeArm(out.arms[1], {
    upper: [-0.5, 0.02, 0.86],
    fore: [-0.66, 0.2, 0.72],
    palm: [0.25, -0.75, 0.6],
    elbow: [-0.5, -0.7, -0.4],
    grip: -0.8,
  });
}

// Knees tucked under the chest, front arm reaching over the nose, back arm thrown up behind.
export function airStance(out: Stance): void {
  shapeTorso(out, {
    pelvis: [-0.08, 0.475, -0.1],
    hips: [24, 38, 0],
    chest: [44, 50, -6],
    head: [78, 16, 0],
  });
  shapeArm(out.arms[0], {
    upper: [0.74, -0.22, -0.6],
    fore: [0.88, 0.06, -0.34],
    palm: [0.1, -1, 0],
    elbow: [0, -0.8, -0.6],
    grip: -0.3,
  });
  shapeArm(out.arms[1], {
    upper: [-0.72, 0.42, 0.48],
    fore: [-0.42, 0.84, 0.32],
    palm: [0.3, -0.8, 0.4],
    elbow: [-0.6, -0.8, 0],
    grip: -0.3,
  });
}

// Shoulders and head lead the spins.
export function leadSpin(out: Stance, twist: number): void {
  lead.setFromAxisAngle(Y_AXIS, (-26 * twist * Math.PI) / 180);
  out.chest.premultiply(lead);
  out.head.premultiply(lead);
  for (const arm of out.arms) {
    arm.upper.applyQuaternion(lead);
    arm.fore.applyQuaternion(lead);
  }
}

interface GrabPlan {
  hand: 0 | 1;
  // Place of the hand along the board and rail it holds: +1 right, -1 left.
  x: number;
  rail: 1 | -1;
  elbow: ArmPlan['elbow'];
  torso: TorsoPlan;
  free: ArmPlan;
}

const GRABS: Record<Grab, GrabPlan> = {
  indy: {
    hand: 1,
    x: -0.1,
    rail: 1,
    elbow: [-0.75, 0.2, 0.6],
    torso: {
      pelvis: [-0.1, 0.46, -0.12],
      hips: [18, 44, 4],
      chest: [30, 62, 16],
      head: [74, 18, 4],
    },
    free: {
      upper: [0.62, 0.5, -0.6],
      fore: [0.42, 0.88, -0.22],
      palm: [0.6, -0.6, 0.4],
      elbow: [0.2, -0.6, -0.7],
      grip: -0.4,
    },
  },
  mute: {
    hand: 0,
    x: 0.1,
    rail: 1,
    elbow: [0.8, 0.2, 0.5],
    torso: {
      pelvis: [-0.09, 0.45, -0.12],
      hips: [14, 44, -4],
      chest: [6, 60, -14],
      head: [66, 16, -4],
    },
    free: {
      upper: [-0.72, 0.42, -0.5],
      fore: [-0.6, 0.78, -0.2],
      palm: [-0.4, -0.7, 0.5],
      elbow: [-0.4, -0.5, -0.7],
      grip: -0.4,
    },
  },
  melon: {
    hand: 0,
    x: 0.04,
    rail: -1,
    elbow: [0.65, 0.1, -0.75],
    torso: {
      pelvis: [-0.05, 0.44, 0.0],
      hips: [42, 18, -4],
      chest: [80, 30, -24],
      head: [86, 14, -4],
    },
    free: {
      upper: [-0.55, 0.5, 0.66],
      fore: [-0.25, 0.86, 0.45],
      palm: [0.5, -0.6, -0.5],
      elbow: [-0.7, -0.6, 0.1],
      grip: -0.4,
    },
  },
  method: {
    hand: 0,
    x: 0.08,
    rail: -1,
    elbow: [0.6, 0.1, -0.8],
    torso: {
      pelvis: [0.0, 0.47, 0.1],
      hips: [36, -22, -8],
      chest: [62, -34, -26],
      head: [82, -14, -8],
    },
    free: {
      upper: [-0.7, 0.55, 0.3],
      fore: [-0.72, 0.68, -0.05],
      palm: [0, -0.8, -0.5],
      elbow: [-0.3, -0.8, 0.3],
      grip: -0.5,
    },
  },
};

export function grabStance(out: Stance, grab: Grab, handSize: number): void {
  const { hand, x, rail, elbow, torso, free } = GRABS[grab];
  shapeTorso(out, torso);
  shapeArm(out.arms[1 - hand], free);
  const arm = out.arms[hand];
  // Fingers wrapped around the rail from outside, palm against it.
  arm.palm.set(0, 0.1, -rail).normalize();
  arm.elbow.set(...elbow).normalize();
  arm.grip = 0.85;
  arm.wrist = 0;
  arm.hold = 1;
  arm.target
    .copy(railPoint(x, rail))
    // From the wrist to the middle of the closed fingers.
    .add(new Vector3(0, 0.105 * handSize * 0.96, rail * 0.03));
}

export function claimStance(out: Stance): void {
  shapeTorso(out, {
    pelvis: [-0.1, 0.89, -0.03],
    hips: [32, 0, 2],
    chest: [58, -12, 0],
    head: [80, -14, 0],
  });
  shapeArm(out.arms[0], {
    upper: [0.62, 0.68, -0.4],
    fore: [0.28, 0.95, -0.12],
    palm: [0.85, 0, 0.5],
    elbow: [0.3, -0.5, -0.8],
    grip: -0.4,
  });
  shapeArm(out.arms[1], {
    upper: [-0.55, 0.7, 0.46],
    fore: [-0.12, 0.97, 0.2],
    palm: [0.9, 0, 0.4],
    elbow: [-0.7, -0.5, 0.2],
    grip: -0.4,
  });
}
