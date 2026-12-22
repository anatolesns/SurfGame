import { type Quaternion, Vector3 } from 'three';
import { clamp } from '@src/core/math';

// Negative inside, positive outside, close to meters near the surface.
export type Field = (x: number, y: number, z: number) => number;

export type Triple = readonly [number, number, number];

export interface Frame {
  position: Vector3;
  rotation: Quaternion;
}

export interface Volume {
  // Bounding sphere, used to skip volumes that cannot matter.
  center: Vector3;
  bound: number;
  // Width of the fillet with the volumes listed before this one.
  blend: number;
  carve: boolean;
  distance: Field;
}

export function smoothMin(a: number, b: number, width: number): number {
  const h = Math.max(width - Math.abs(a - b), 0) / width;
  return Math.min(a, b) - (h * h * h * width) / 6;
}

export function place(frame: Frame, [x, y, z]: Triple): Vector3 {
  return new Vector3(x, y, z).applyQuaternion(frame.rotation).add(frame.position);
}

// Rows of the rotation from bind space to the local axes of a frame.
function localAxes(rotation: Quaternion): [Vector3, Vector3, Vector3] {
  return [
    new Vector3(1, 0, 0).applyQuaternion(rotation),
    new Vector3(0, 1, 0).applyQuaternion(rotation),
    new Vector3(0, 0, 1).applyQuaternion(rotation),
  ];
}

export function ellipsoid(center: Vector3, rotation: Quaternion, radii: Triple, blend: number) {
  const [u, v, w] = localAxes(rotation);
  const { x: cx, y: cy, z: cz } = center;
  const [a, b, c] = radii.map((radius) => 1 / radius);
  const smallest = Math.min(...radii);
  const volume: Volume = {
    center,
    bound: Math.max(...radii),
    blend,
    carve: false,
    distance(x, y, z) {
      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;
      const px = (dx * u.x + dy * u.y + dz * u.z) * a;
      const py = (dx * v.x + dy * v.y + dz * v.z) * b;
      const pz = (dx * w.x + dy * w.y + dz * w.z) * c;
      const k0 = Math.sqrt(px * px + py * py + pz * pz);
      if (k0 < 0.05) return -smallest;
      const k1 = Math.sqrt(px * px * a * a + py * py * b * b + pz * pz * c * c);
      return (k0 * (k0 - 1)) / k1;
    },
  };
  return volume;
}

// Capsule with a radius at each end. `flat` squeezes it along a direction, for sheet-like muscles.
export function cone(
  from: Vector3,
  to: Vector3,
  radiusFrom: number,
  radiusTo: number,
  blend: number,
  flat?: { normal: Vector3; ratio: number },
): Volume {
  const axis = to.clone().sub(from);
  const inverse = 1 / axis.lengthSq();
  const { x: ax, y: ay, z: az } = from;
  const { x: bx, y: by, z: bz } = axis;
  const normal = flat ? flat.normal.clone().projectOnPlane(axis).normalize() : new Vector3();
  const { x: nx, y: ny, z: nz } = normal;
  const squeeze = flat ? 1 / (flat.ratio * flat.ratio) - 1 : 0;
  const ratio = flat ? flat.ratio : 1;
  return {
    center: from.clone().add(to).multiplyScalar(0.5),
    bound: axis.length() / 2 + Math.max(radiusFrom, radiusTo),
    blend,
    carve: false,
    distance(x, y, z) {
      let dx = x - ax;
      let dy = y - ay;
      let dz = z - az;
      let t = (dx * bx + dy * by + dz * bz) * inverse;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      dx -= bx * t;
      dy -= by * t;
      dz -= bz * t;
      const radius = radiusFrom + (radiusTo - radiusFrom) * t;
      const across = dx * nx + dy * ny + dz * nz;
      const length2 = dx * dx + dy * dy + dz * dz;
      if (squeeze === 0) return Math.sqrt(length2) - radius;
      const q = Math.sqrt(length2 + across * across * squeeze) / radius;
      if (q < 0.05) return -radius * ratio;
      return Math.sqrt(length2) * (1 - 1 / q);
    },
  };
}

export function carve(volume: Volume): Volume {
  return { ...volume, carve: true };
}

function blendAll(volumes: readonly Volume[], x: number, y: number, z: number): number {
  let result = 1;
  for (const { center, bound, blend, carve: cut, distance } of volumes) {
    const dx = x - center.x;
    const dy = y - center.y;
    const dz = z - center.z;
    // A volume matters when its bounding sphere comes close enough to the current surface.
    const reach = bound + blend + (cut ? -result : result);
    if (reach <= 0 || dx * dx + dy * dy + dz * dz >= reach * reach) continue;
    const value = distance(x, y, z);
    result = cut ? -smoothMin(-result, value, blend) : smoothMin(result, value, blend);
  }
  return result;
}

// Side of the cubes in which only the volumes that matter are visited.
const CUBE = 0.055;

// Distance to the union of the volumes, blended in order.
export function blendVolumes(volumes: readonly Volume[]): Field {
  const cubes = new Map<number, readonly Volume[]>();
  const middle = new Vector3();
  const gather = (i: number, j: number, k: number) => {
    middle.set(i + 0.5, j + 0.5, k + 0.5).multiplyScalar(CUBE);
    // The further from the skin, the more volumes are about as close as the closest one.
    const depth = Math.abs(blendAll(volumes, middle.x, middle.y, middle.z));
    return volumes.filter(
      ({ center, bound, blend }) =>
        center.distanceTo(middle) < bound + blend + depth + 2.5 * CUBE * Math.sqrt(0.75),
    );
  };
  return (x, y, z) => {
    const i = Math.floor(x / CUBE);
    const j = Math.floor(y / CUBE);
    const k = Math.floor(z / CUBE);
    const key = ((i + 128) * 256 + j + 128) * 256 + k + 128;
    let list = cubes.get(key);
    if (!list) {
      list = gather(i, j, k);
      cubes.set(key, list);
    }
    return blendAll(list, x, y, z);
  };
}

const EPSILON = 0.0022;

// Unit gradient, sampled on a tetrahedron. Upward where the field is flat: never a null vector.
export function fieldNormal(field: Field, x: number, y: number, z: number, out: Vector3): Vector3 {
  const a = field(x + EPSILON, y - EPSILON, z - EPSILON);
  const b = field(x - EPSILON, y - EPSILON, z + EPSILON);
  const c = field(x - EPSILON, y + EPSILON, z - EPSILON);
  const d = field(x + EPSILON, y + EPSILON, z + EPSILON);
  out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
  return out.lengthSq() > 1e-12 ? out.normalize() : out.set(0, 1, 0);
}

// How much of the space above a point of the skin is free, to darken the folds of the body.
export function openness(field: Field, { x, y, z }: Vector3, normal: Vector3): number {
  let closed = 0;
  for (const [reach, weight] of [
    [0.012, 1.1],
    [0.035, 0.75],
    [0.075, 0.5],
  ]) {
    const free = field(x + normal.x * reach, y + normal.y * reach, z + normal.z * reach);
    closed += (weight * Math.max(0, reach - free)) / reach;
  }
  return clamp(1 - 0.42 * closed, 0.3, 1);
}
