import { Vector3 } from 'three';
import type { Features } from './headShape';
import type { Frame, Volume } from './field';

// Muscles and bones of a look. Paired parts are described on the left side only.
export interface Physique {
  features: Features;
  // Hand size, 1 for a hand of 19 cm.
  hand: number;
  core: () => Volume[];
  torsoSide: (frames: readonly Frame[]) => Volume[];
  arm: (frames: readonly Frame[]) => Volume[];
  leg: (frames: readonly Frame[]) => Volume[];
}

export function mirrorVolume(volume: Volume): Volume {
  return {
    ...volume,
    center: new Vector3(-volume.center.x, volume.center.y, volume.center.z),
    distance: (x, y, z) => volume.distance(-x, y, z),
  };
}
