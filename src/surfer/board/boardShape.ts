import { Vector3 } from 'three';
import { lerp, saturate, smoothstep } from '@src/core/math';

// Shortboard in the axes of the rig: +X nose, +Y deck, +Z right rail, waterline at Y = 0.
export const HALF_LENGTH = 0.94;
export const PAD = { tail: -0.845, front: -0.425, thickness: 0.005 };

const OUTLINE: readonly (readonly [x: number, halfWidth: number])[] = [
  [-0.94, 0.078],
  [-0.925, 0.094],
  [-0.88, 0.119],
  [-0.8, 0.149],
  [-0.64, 0.187],
  [-0.45, 0.218],
  [-0.2, 0.2435],
  [0.04, 0.25],
  [0.25, 0.2405],
  [0.45, 0.212],
  [0.635, 0.163],
  [0.77, 0.112],
  [0.86, 0.069],
  [0.915, 0.036],
  [0.94, 0.008],
];

// Monotone cubic through the outline points.
export function halfWidth(x: number): number {
  const last = OUTLINE.length - 1;
  if (x <= OUTLINE[0][0]) return OUTLINE[0][1];
  if (x >= OUTLINE[last][0]) return OUTLINE[last][1];
  let i = 0;
  while (OUTLINE[i + 1][0] < x) i++;
  const slope = (j: number) =>
    (OUTLINE[j + 1][1] - OUTLINE[j][1]) / (OUTLINE[j + 1][0] - OUTLINE[j][0]);
  const tangent = (j: number) => {
    if (j === 0) return slope(0);
    if (j === last) return slope(last - 1);
    const before = slope(j - 1);
    const after = slope(j);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const width = OUTLINE[i + 1][0] - OUTLINE[i][0];
  const t = (x - OUTLINE[i][0]) / width;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * OUTLINE[i][1] +
    (t3 - 2 * t2 + t) * width * tangent(i) +
    (3 * t2 - 2 * t3) * OUTLINE[i + 1][1] +
    (t3 - t2) * width * tangent(i + 1)
  );
}

// Height of the bottom along the stringer: rocker in the nose and in the tail.
export function rocker(x: number): number {
  const nose = Math.max(0, x + 0.04) / 0.98;
  const tail = Math.max(0, -0.04 - x) / 0.9;
  return -0.03 + 0.128 * nose ** 2.7 + 0.052 * tail ** 2.1;
}

export function thickness(x: number): number {
  const s = Math.abs(x - 0.03) / 0.95;
  return lerp(0.061, 0.014, s ** 3);
}

// Height of the rail edge between bottom (0) and deck (1): low and hard in the tail.
export function railApex(x: number): number {
  return lerp(0.3, 0.44, smoothstep(-0.9, -0.3, x));
}

// Deck without the pad. `side` is the distance to the stringer divided by the half width.
export function deckProfile(side: number): number {
  return Math.sqrt(1 - saturate(side) ** 3.4);
}

export function padHalfWidth(x: number): number {
  return Math.min(0.142, halfWidth(x) - 0.027);
}

// The front edge of the pad is a shallow arc.
export function padFront(z: number): number {
  return PAD.front - 1.6 * z * z;
}

export function padHeight(x: number, z: number): number {
  const edge = 0.004;
  const inside =
    smoothstep(PAD.tail - edge, PAD.tail + edge, x) *
    (1 - smoothstep(padFront(z) - edge, padFront(z) + edge, x)) *
    (1 - smoothstep(padHalfWidth(x) - edge, padHalfWidth(x) + edge, Math.abs(z)));
  const kick = 0.027 * (1 - smoothstep(PAD.tail, PAD.tail + 0.078, x));
  const arch = 0.006 * (1 - smoothstep(0.014, 0.05, Math.abs(z)));
  return inside * (PAD.thickness + kick + arch);
}

export function deckHeight(x: number, z: number): number {
  const apex = railApex(x);
  const side = Math.abs(z) / halfWidth(x);
  const rise = lerp(apex, 1, deckProfile(side));
  return rocker(x) + thickness(x) * rise + padHeight(x, z);
}

export function deckNormal(x: number, z: number, reach: number): Vector3 {
  const alongX = (deckHeight(x + reach, z) - deckHeight(x - reach, z)) / (2 * reach);
  const alongZ = (deckHeight(x, z + reach) - deckHeight(x, z - reach)) / (2 * reach);
  return new Vector3(-alongX, 1, -alongZ).normalize();
}

// Edge of the board where a hand can hold it. side: +1 right rail, -1 left rail.
export function railPoint(x: number, side: number): Vector3 {
  return new Vector3(x, rocker(x) + thickness(x) * railApex(x), side * halfWidth(x));
}
