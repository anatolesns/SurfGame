import { Vector3 } from 'three';
import { smoothstep } from '@src/core/math';
import type { Triple } from '@src/surfer/body/field';

const probe = new Vector3();

// Blood close to the surface: knees, elbows, knuckles, heels look warmer. `points` in bind space.
export function warmth(
  position: Vector3,
  points: readonly { at: Vector3; radius: number }[],
): number {
  let warm = 0;
  for (const { at, radius } of points) {
    probe.set(Math.abs(position.x), position.y, position.z);
    warm = Math.max(warm, 1 - smoothstep(0.25, 1, probe.distanceTo(at) / radius));
  }
  return warm;
}

export function skinTint(shade: number, warm: number): Triple {
  // Folds of skin turn red before they turn dark.
  const depth = 1 - shade;
  return [
    1 - 0.72 * depth,
    (1 - 0.98 * depth) * (1 - 0.13 * warm),
    (1 - 1.06 * depth) * (1 - 0.2 * warm),
  ];
}
