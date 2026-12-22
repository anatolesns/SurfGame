import { Vector3 } from 'three';
import { lerp, smoothstep } from '@src/core/math';
import { type Field, fieldNormal, type Triple } from '@src/surfer/body/field';
import type { SkinBuffer } from '@src/surfer/body/skinBuffer';
import type { Influences } from '@src/surfer/body/skinWeights';

// A tapered lock of wet hair, combed over the head then hanging.
export interface Lock {
  root: Vector3;
  // Direction in which it is combed, and pull of gravity along the way.
  comb: Vector3;
  gravity: number;
  length: number;
  width: number;
  thickness: number;
  // Height above the skin at the root and at the tip.
  lift: readonly [root: number, tip: number];
  // Side to side undulation: amplitude in meters, number of waves, phase.
  wave: readonly [amplitude: number, count: number, phase: number];
}

export interface LockPoint {
  center: Vector3;
  // Away from the head.
  normal: Vector3;
}

export interface LockPaint {
  // t: 0 root, 1 tip. face: 1 on the ridge of the lock, 0 underneath.
  color: (t: number, face: number) => Triple;
  influences: (t: number, position: Vector3) => Influences;
  columns: number;
  roughness: number;
  // Share of the direction away from the head in the normals: the hair is shaded as one mass.
  mass: number;
}

const DOWN = new Vector3(0, -1, 0);

// Follows the skin from the root, pushed out of the body by its distance field.
export function layLock(lock: Lock, body: Field, steps: number): LockPoint[] {
  const { root, comb, gravity, length, lift } = lock;
  const center = root.clone();
  const heading = comb.clone().normalize();
  const normal = new Vector3();
  const points: LockPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (i > 0) {
      heading.addScaledVector(DOWN, gravity / steps).normalize();
      center.addScaledVector(heading, length / steps);
    }
    fieldNormal(body, center.x, center.y, center.z, normal);
    const height = body(center.x, center.y, center.z);
    const wanted = lerp(lift[0], lift[1], t);
    if (height < wanted) {
      center.addScaledVector(normal, wanted - height);
      heading.addScaledVector(normal, -Math.min(0, heading.dot(normal))).normalize();
    }
    points.push({ center: center.clone(), normal: normal.clone() });
  }
  return points;
}

// Pointed at the tip, and at the root so that it dives into the hair around it.
function girth(t: number): number {
  const root = 0.25 + 0.75 * smoothstep(0, 0.24, t);
  return root * Math.sqrt(Math.max(0, 1 - t ** 2.2)) + 0.02;
}

export function addLock(buffer: SkinBuffer, points: LockPoint[], lock: Lock, paint: LockPaint) {
  const { columns } = paint;
  const [amplitude, count, phase] = lock.wave;
  const last = points.length - 1;
  const tangent = new Vector3();
  const side = new Vector3(1, 0, 0);
  const up = new Vector3();
  const across = new Vector3();
  // Hair that points straight away from the head has no side of its own: it keeps the last one.
  const turnSide = (away: Vector3) => {
    across.crossVectors(tangent, away);
    if (across.lengthSq() > 1e-8) side.copy(across).normalize();
  };
  const centers = points.map(({ center, normal }, i) => {
    const t = i / last;
    const before = points[Math.max(0, i - 1)].center;
    const after = points[Math.min(last, i + 1)].center;
    tangent.subVectors(after, before).normalize();
    turnSide(normal);
    const angle = phase + t * count * Math.PI * 2;
    const swing = amplitude * Math.min(1, t * 1.7);
    return center
      .clone()
      .addScaledVector(side, swing * Math.sin(angle))
      .addScaledVector(normal, 0.35 * swing * Math.cos(angle + 0.7));
  });
  const position = new Vector3();
  const normal = new Vector3();
  let previous: number[] = [];
  points.forEach((point, i) => {
    const t = i / last;
    tangent.subVectors(centers[Math.min(last, i + 1)], centers[Math.max(0, i - 1)]).normalize();
    turnSide(point.normal);
    up.crossVectors(side, tangent);
    const width = lock.width * girth(t);
    const thickness = lock.thickness * girth(t);
    const ring = Array.from({ length: columns }, (_, column) => {
      const angle = (column / columns) * Math.PI * 2;
      const beside = Math.cos(angle);
      const above = Math.sin(angle);
      position
        .copy(centers[i])
        .addScaledVector(side, beside * width)
        .addScaledVector(up, above * thickness);
      normal
        .copy(side)
        .multiplyScalar(beside / width)
        .addScaledVector(up, above / thickness)
        .normalize()
        .lerp(point.normal, paint.mass)
        .normalize();
      return buffer.push({
        position,
        normal,
        uv: [0, 0],
        color: paint.color(t, 0.5 + 0.5 * above),
        finish: [paint.roughness, 0.55 + 0.45 * above],
        influences: paint.influences(t, position),
      });
    });
    previous.forEach((a, column) => {
      const next = (column + 1) % columns;
      buffer.triangle(a, ring[column], previous[next]);
      buffer.triangle(previous[next], ring[column], ring[next]);
    });
    previous = ring;
  });
}
