import { type Quaternion, type Vector3 } from 'three';
import { cone, ellipsoid, type Frame, place, type Triple, type Volume } from './field';
import { loft, type LoftOptions, type Section } from './loft';

export interface Sculptor {
  at(point: Triple): Vector3;
  ball(center: Triple, radii: Triple, blend: number, tilt?: Quaternion): Volume;
  limb(from: Triple, to: Triple, radii: readonly [number, number], blend: number): Volume;
  loft(sections: readonly Section[], options: LoftOptions): Volume;
}

function resize(sections: readonly Section[], girth: number, length: number): Section[] {
  return sections.map(([along, x, z, left, right, front, back]) => [
    along * length,
    x * girth,
    z * girth,
    left * girth,
    right * girth,
    front * girth,
    back * girth,
  ]);
}

// Places volumes in the axes of a bone, across it scaled by `girth` and along it by `length`.
export function sculptor(frame: Frame, girth = 1, length = girth): Sculptor {
  const at = ([x, y, z]: Triple) => place(frame, [x * girth, y * length, z * girth]);
  return {
    at,
    ball: (center, [a, b, c], blend, tilt) =>
      ellipsoid(
        at(center),
        tilt ? frame.rotation.clone().multiply(tilt) : frame.rotation,
        [a * girth, b * length, c * girth],
        blend * girth,
      ),
    limb: (from, to, [a, b], blend) => cone(at(from), at(to), a * girth, b * girth, blend * girth),
    loft: (sections, options) => {
      const [start, end] = options.caps ?? [0.02, 0.02];
      return loft(frame, resize(sections, girth, length), {
        ...options,
        blend: options.blend * girth,
        caps: [start * girth, end * girth],
      });
    },
  };
}
