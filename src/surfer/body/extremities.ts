import { Vector3 } from 'three';
import { BONE } from '@src/surfer/skeleton';
import { type Frame, place, type Triple, type Volume } from './field';
import type { Section } from './loft';
import { type Sculptor, sculptor } from './sculptor';

const PALM: readonly Section[] = [
  [0, 0, 0, 0.0185, 0.0195, 0.027, 0.0265],
  [0.02, 0, 0, 0.0175, 0.019, 0.03, 0.029],
  [0.05, -0.001, 0, 0.0145, 0.017, 0.037, 0.036],
  [0.078, -0.002, 0, 0.0125, 0.0135, 0.0405, 0.0395],
  [0.096, -0.004, 0, 0.0095, 0.0105, 0.037, 0.036],
];

interface Finger {
  // Knuckle position in the palm: distance from the wrist, side (+ toward the thumb).
  along: number;
  side: number;
  splay: number;
  lengths: Triple;
  radius: number;
}

const FINGERS: readonly Finger[] = [
  { along: 0.088, side: 0.0305, splay: 0.07, lengths: [0.04, 0.025, 0.018], radius: 0.0094 },
  { along: 0.093, side: 0.0098, splay: 0.015, lengths: [0.044, 0.028, 0.019], radius: 0.0096 },
  { along: 0.09, side: -0.0108, splay: -0.04, lengths: [0.041, 0.026, 0.018], radius: 0.009 },
  { along: 0.081, side: -0.0302, splay: -0.11, lengths: [0.032, 0.02, 0.016], radius: 0.008 },
];

function finger(hand: Sculptor, { along, side, splay, lengths, radius }: Finger): Volume[] {
  const joints: Triple[] = [[-0.002, -along, side]];
  let bend = 0;
  lengths.forEach((length, i) => {
    // Relaxed in the bind pose, in radians.
    bend += [0.35, 0.45, 0.3][i];
    const [x, y, z] = joints[i];
    const step = length / Math.hypot(1, splay);
    joints.push([x - Math.sin(bend) * step, y - Math.cos(bend) * step, z + splay * step]);
  });
  return [
    hand.limb(joints[0], joints[1], [radius * 1.06, radius], 0.006),
    hand.limb(joints[1], joints[2], [radius, radius * 0.9], 0.004),
    hand.limb(joints[2], joints[3], [radius * 0.9, radius * 0.76], 0.004),
  ];
}

export function handVolumes(frames: readonly Frame[], scale: number): Volume[] {
  const hand = sculptor(frames[BONE.hand], scale);
  return [
    hand.loft(PALM, { blend: 0.02, down: true, square: 0.35, caps: [0.03, 0.012] }),
    // bases of the thumb and of the little finger
    hand.ball([-0.011, -0.04, 0.026], [0.0145, 0.033, 0.017], 0.014),
    hand.ball([-0.011, -0.045, -0.024], [0.011, 0.034, 0.013], 0.014),
    hand.limb([-0.006, -0.02, 0.026], [-0.013, -0.056, 0.052], [0.0135, 0.0125], 0.014),
    hand.limb([-0.013, -0.056, 0.052], [-0.018, -0.086, 0.063], [0.0118, 0.0108], 0.006),
    hand.limb([-0.018, -0.086, 0.063], [-0.023, -0.109, 0.068], [0.0108, 0.0085], 0.005),
    ...FINGERS.flatMap((item) => finger(hand, item)),
  ];
}

const TOES: readonly { from: Triple; to: Triple; radii: readonly [number, number] }[] = [
  { from: [-0.026, -0.06, 0.14], to: [-0.021, -0.0635, 0.187], radii: [0.016, 0.0138] },
  { from: [-0.006, -0.062, 0.145], to: [-0.002, -0.067, 0.188], radii: [0.0112, 0.0095] },
  { from: [0.0095, -0.063, 0.139], to: [0.0125, -0.0675, 0.179], radii: [0.0104, 0.0089] },
  { from: [0.0225, -0.064, 0.13], to: [0.0258, -0.068, 0.167], radii: [0.0099, 0.0084] },
  { from: [0.034, -0.0645, 0.118], to: [0.0375, -0.0685, 0.152], radii: [0.0096, 0.008] },
];

// Axes of the ankle: +Z toward the toes, +X toward the little toe.
export function footVolumes(frames: readonly Frame[], ankle: number): Volume[] {
  const frame = frames[BONE.foot];
  // The foot below is drawn with its ankle joint at 0.079.
  const foot = sculptor(frame, ankle / 0.079);
  return [
    // heel, instep, outer and inner edges, ball
    foot.ball([0.001, -0.046, -0.022], [0.031, 0.036, 0.036], 0.03),
    foot.limb([0, -0.012, 0.004], [-0.007, -0.05, 0.095], [0.035, 0.024], 0.03),
    foot.limb([0.012, -0.058, -0.012], [0.021, -0.062, 0.105], [0.024, 0.018], 0.02),
    foot.limb([-0.012, -0.05, 0], [-0.024, -0.059, 0.115], [0.024, 0.021], 0.02),
    foot.ball([-0.001, -0.06, 0.122], [0.046, 0.02, 0.034], 0.016),
    ...TOES.map(({ from, to, radii }) => foot.limb(from, to, radii, 0.007)),
    soleCut(frame, ankle),
  ];
}

// Removes everything under the sole, so that the foot sits flat on the deck.
function soleCut(foot: Frame, ankle: number): Volume {
  const up = new Vector3(0, 1, 0).applyQuaternion(foot.rotation);
  const level = up.dot(foot.position) - ankle;
  return {
    center: place(foot, [0, -0.6, 0]),
    bound: 0.6,
    blend: 0.012,
    carve: true,
    distance: (x, y, z) => up.x * x + up.y * y + up.z * z - level,
  };
}
