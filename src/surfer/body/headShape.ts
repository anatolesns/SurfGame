import { Vector3 } from 'three';
import { turn } from '@src/surfer/skeleton';
import { carve, type Frame, place, type Triple, type Volume } from './field';
import type { Section } from './loft';
import { sculptor } from './sculptor';

// What makes one face different from another. Meters, for a head of 23 cm.
export interface Features {
  size: number;
  face: readonly Section[];
  jaw: number;
  chin: number;
  brow: number;
  nose: number;
  lips: number;
  throat: number;
}

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);

// Axes centered between the ears at eye level, +Z toward the face.
export function headCenter(skull: Frame, f: Features): Volume[] {
  const head = sculptor(skull, f.size);
  return [
    head.ball([0, 0.036, -0.014], [0.0745, 0.081, 0.093], 0.03),
    head.loft(f.face, { blend: 0.03, square: 0.3, caps: [0.01, 0.02] }),
    // floor of the mouth
    head.limb([0, -0.0875, 0.05], [0, -0.068, 0.0], [0.0185, 0.039], 0.03),
    head.ball([0, -0.0995, 0.075], [f.chin, 0.0148, 0.015], 0.016),
    // muzzle
    head.ball([0, -0.066, 0.0635], [0.033, 0.027, 0.027], 0.018),
    // nose: body, bridge, tip
    head.limb([0, 0.014, 0.074], [0, -0.031, 0.084], [0.0095, 0.0145], 0.012),
    head.limb([0, 0.007, 0.085], [0, -0.031, 0.0985 + f.nose], [0.0062, 0.0078], 0.009),
    head.ball([0, -0.0355, 0.1 + f.nose], [0.0092, 0.0082, 0.0105], 0.008),
    // throat
    head.ball([0, -0.138, f.throat], [0.011, 0.016, 0.012], 0.018),
  ];
}

export function headSide(skull: Frame, f: Features): Volume[] {
  const head = sculptor(skull, f.size);
  const outward = turn(Y_AXIS, 14);
  return [
    // jaw
    head.limb([f.jaw, -0.06, 0.006], [0.019, -0.0985, 0.063], [0.0135, 0.0135], 0.024),
    head.limb([0.059, -0.018, -0.002], [f.jaw, -0.06, 0.004], [0.0125, 0.0128], 0.028),
    // cheekbone, brow
    head.ball([0.044, -0.025, 0.051], [0.0215, 0.018, 0.0205], 0.034, turn(Y_AXIS, 30)),
    head.limb([0.011, 0.0185, 0.0815], [0.045, 0.0205, 0.0655], [f.brow, f.brow * 0.9], 0.02),
    // eye socket, then the eye and its lids
    carve(head.ball([0.0325, -0.001, 0.0945], [0.018, 0.0115, 0.0135], 0.015, outward)),
    head.ball([0.0318, -0.002, 0.0685], [0.0155, 0.0115, 0.0128], 0.008, outward),
    // wing of the nose
    head.ball(
      [0.0113, -0.0385, 0.0895 + f.nose * 0.5],
      [0.007, 0.007, 0.0105],
      0.007,
      turn(Y_AXIS, 18),
    ),
    // lips and the line between them
    head.limb([0.0035, -0.0605, 0.0885], [0.022, -0.0662, 0.0795], [f.lips, 0.0025], 0.008),
    head.limb([0, -0.0728, 0.0868], [0.0185, -0.0688, 0.0795], [f.lips + 0.001, 0.0026], 0.008),
    carve(head.limb([0, -0.0666, 0.0968], [0.0245, -0.0676, 0.0845], [0.0017, 0.0014], 0.005)),
    // sternomastoid
    head.limb([0.05, -0.055, -0.022], [0.018, -0.205, 0.014], [0.0125, 0.0085], 0.03),
  ];
}

// Rim of the ear in its own plane, from the root in front of it, over the top, down to the lobe.
const HELIX: readonly Triple[] = [
  [0.0005, 0.004, 0.0085],
  [0.0022, 0.0165, 0.0145],
  [0.0034, 0.0268, 0.0065],
  [0.0038, 0.0262, -0.006],
  [0.0036, 0.0145, -0.0155],
  [0.0028, -0.001, -0.0165],
  [0.0014, -0.0145, -0.011],
];

// Axes of an ear: +X away from the head, +Z toward the face.
export function earVolumes(skull: Frame, f: Features): Volume[] {
  const ear = sculptor(
    {
      position: place(skull, [0.0745 * f.size, -0.0115 * f.size, -0.0085 * f.size]),
      rotation: skull.rotation.clone().multiply(turn(Y_AXIS, -26)).multiply(turn(X_AXIS, -13)),
    },
    f.size,
  );
  return [
    ear.ball([-0.006, -0.002, 0.007], [0.0105, 0.021, 0.0105], 0.01),
    ear.ball([0, 0.003, -0.001], [0.0036, 0.0255, 0.0165], 0.005),
    ...HELIX.slice(1).map((point, i) => ear.limb(HELIX[i], point, [0.0032, 0.0032], 0.0035)),
    ear.limb([0.0028, 0.0125, -0.0055], [0.0024, -0.0125, -0.0065], [0.0027, 0.0026], 0.005),
    ear.ball([0.0002, -0.0235, -0.0008], [0.0038, 0.0085, 0.0078], 0.006),
    carve(ear.ball([0.0065, -0.0035, 0.001], [0.0068, 0.0115, 0.0072], 0.004)),
    ear.ball([0.0018, -0.0062, 0.0105], [0.0036, 0.0058, 0.0036], 0.004),
  ];
}
