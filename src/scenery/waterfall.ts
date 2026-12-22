import { Vector3 } from 'three';
import { lerp, smoothstep } from '@src/core/math';
import { addPuff, type Ground } from './mist';
import type { VeilBuilder } from './veils';

interface Fall {
  // Where the stream starts on the relief. It is drawn between both altitudes only.
  spring: readonly [number, number];
  top: number;
  foot: number;
  // Half width at the foot, in meters.
  width: number;
}

const STEP = 5;

// Path of a drop of water running down the relief, one point every few meters.
export function traceStream(
  { heightAt }: Ground,
  { spring, top, foot }: Omit<Fall, 'width'>,
): Vector3[] {
  let [x, z] = spring;
  let dx = 0;
  let dz = 0;
  const path: Vector3[] = [];
  for (let i = 0; i < 400; i++) {
    const y = heightAt(x, z);
    if (y < foot) break;
    if (y <= top) path.push(new Vector3(x, y, z));
    dx = 0.4 * dx - (heightAt(x + 6, z) - heightAt(x - 6, z)) / 12;
    dz = 0.4 * dz - (heightAt(x, z + 6) - heightAt(x, z - 6)) / 12;
    const length = Math.hypot(dx, dz);
    if (length < 1e-4) break;
    dx /= length;
    dz /= length;
    x += dx * STEP;
    z += dz * STEP;
  }
  return path;
}

// Ribbon of white water hugging the cliff, and the cloud of spray at its foot.
export function addWaterfall(veils: VeilBuilder, ground: Ground, fall: Fall): void {
  const path = traceStream(ground, fall);
  const last = path.length - 1;
  if (last < 2) return;
  const { heightAt } = ground;
  const slope = new Vector3();
  const normal = new Vector3();
  const flow = new Vector3();
  const across = new Vector3();
  let run = 0;
  veils.anchor = path[0].x;
  veils.sheet(path.length, 5, (vertex, row, column) => {
    const point = path[row];
    if (column === 0) {
      slope
        .set(
          heightAt(point.x - 8, point.z) - heightAt(point.x + 8, point.z),
          16,
          heightAt(point.x, point.z - 8) - heightAt(point.x, point.z + 8),
        )
        .normalize();
      // The ribbon turns slowly, or it would fold over the ledges.
      normal.lerp(slope, row === 0 ? 1 : 0.3).normalize();
      flow
        .copy(path[Math.min(last, row + 1)])
        .sub(path[Math.max(0, row - 1)])
        .normalize();
      across.crossVectors(flow, normal).normalize();
      if (row > 0) run += point.distanceTo(path[row - 1]);
    }
    const t = row / last;
    const side = column / 2 - 1;
    const half = fall.width * lerp(0.36, 1, t) * (1 + 0.16 * Math.sin(run * 0.11));
    vertex.position
      .copy(point)
      .addScaledVector(across, side * half)
      .addScaledVector(normal, 3.5 + 2 * (1 - side * side));
    vertex.u = side * half;
    vertex.v = run;
    vertex.stream = 1;
    vertex.tone = side;
    vertex.alpha = smoothstep(0, 0.12, t) * smoothstep(1, 0.8, t);
  });

  // In front of the ledge that hides the last meters from the ride.
  const { x, y, z } = path[last];
  addPuff(veils, {
    center: [x - 26, y + fall.width * 1.2, z + 26],
    width: fall.width * 7,
    height: fall.width * 6,
    density: 0.55,
  });
}
