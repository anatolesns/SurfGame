import { Vector3 } from 'three';

export interface TwoBone {
  // Unit directions of the upper and lower bones.
  upper: Vector3;
  lower: Vector3;
  // How far the target was out of reach, 0 when it was reached.
  missing: number;
}

const toTarget = new Vector3();
const bend = new Vector3();

// Joint angles that bring the end of a two-bone limb onto a target, bent toward `pole` (a direction).
export function solveTwoBone(
  root: Vector3,
  target: Vector3,
  upperLength: number,
  lowerLength: number,
  pole: Vector3,
  out: TwoBone,
): TwoBone {
  toTarget.subVectors(target, root);
  const distance = toTarget.length();
  const longest = (upperLength + lowerLength) * 0.9995;
  const shortest = Math.abs(upperLength - lowerLength) + 1e-4;
  const reach = Math.min(Math.max(distance, shortest), longest);
  toTarget.divideScalar(distance || 1);

  bend.copy(pole).addScaledVector(toTarget, -pole.dot(toTarget));
  if (bend.lengthSq() < 1e-8) {
    // The pole is on the axis: any perpendicular will do.
    bend.set(toTarget.y, toTarget.z, toTarget.x);
    bend.addScaledVector(toTarget, -bend.dot(toTarget));
  }
  bend.normalize();

  const along =
    (reach * reach + upperLength * upperLength - lowerLength * lowerLength) / (2 * reach);
  const aside = Math.sqrt(Math.max(0, upperLength * upperLength - along * along));
  out.upper.copy(toTarget).multiplyScalar(along).addScaledVector(bend, aside).normalize();
  out.lower
    .copy(toTarget)
    .multiplyScalar(reach)
    .addScaledVector(out.upper, -upperLength)
    .normalize();
  out.missing = Math.max(0, distance - longest);
  return out;
}
