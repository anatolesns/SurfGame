import { modulo } from '@src/core/math';
import { createRandom, randomBetween } from '@src/core/random';

export type LandmarkKind = 'vaa' | 'poti' | 'catamaran' | 'jetski' | 'buoy' | 'lineup';

export interface Landmark {
  kind: LandmarkKind;
  // Coast abscissa, distance to the wave line, heading.
  x: number;
  z: number;
  yaw: number;
}

export interface LandmarkPlan {
  readonly landmarks: readonly Landmark[];
  // The coast of landmarks repeats with this period.
  readonly period: number;
}

interface Mooring {
  far: number;
  near: number;
  yaw: number;
}

// As near as the lane of the guest boat allows: the chase camera looks toward the wave, and loses
// what is further out long before the player reaches it. Headings give it a three-quarter view,
// with the crews on the side of the wave.
const MOORINGS: Record<LandmarkKind, Mooring> = {
  vaa: { far: -37, near: -33, yaw: 2.58 },
  poti: { far: -31, near: -28.5, yaw: 2.95 },
  catamaran: { far: -44, near: -38, yaw: 2.75 },
  jetski: { far: -31, near: -28.5, yaw: -0.95 },
  buoy: { far: -31, near: -28.5, yaw: 0 },
  lineup: { far: -31, near: -28.5, yaw: -1.35 },
};

// Two neighbours of the same kind are always further apart than the eye can see.
const SEQUENCE: readonly LandmarkKind[] = [
  ...(['vaa', 'jetski', 'poti', 'buoy', 'catamaran'] as const),
  ...(['jetski', 'vaa', 'buoy', 'poti', 'catamaran'] as const),
];
const FIRST = 104;

export function planLandmarks(seed: number): LandmarkPlan {
  const random = createRandom(seed);
  const moor = (kind: LandmarkKind, x: number): Landmark => {
    const { far, near, yaw } = MOORINGS[kind];
    return {
      kind,
      x,
      z: randomBetween(random, far, near),
      yaw: yaw + randomBetween(random, -0.12, 0.12),
    };
  };
  const landmarks: Landmark[] = [];
  let x = FIRST;
  SEQUENCE.forEach((kind, i) => {
    landmarks.push(moor(kind, x));
    const gap = randomBetween(random, 185, 345);
    // The lineup sits halfway to the next landmark after these ones.
    if ([0, 3, 6, 8].includes(i)) landmarks.push(moor('lineup', x + gap * 0.5));
    x += gap;
  });
  return { landmarks, period: x - FIRST };
}

// Distance kept behind the player before a landmark is sent to the next lap.
const BEHIND = 70;

// World X of a landmark on the current lap, in [-BEHIND, period - BEHIND].
export function landmarkAhead(landmark: Landmark, travel: number, period: number): number {
  return modulo(landmark.x - travel + BEHIND, period) - BEHIND;
}
