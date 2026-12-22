import { Ray, Vector3 } from 'three';
import { createSurfacePoint, type WaveSurface } from '@src/wave/surface';

const LAST_SKIN = 20;
const STEP_U = 0.4;
const ray = new Ray();
const hit = new Vector3();
const point = createSurfacePoint();

// Whether the water stands between two points, checked against the triangles of the wave.
export function isHidden(wave: WaveSurface, from: Vector3, to: Vector3): boolean {
  const start = Math.min(from.x, to.x) - 1;
  const columns = Math.ceil((Math.abs(to.x - from.x) + 2) / STEP_U);
  const grid: Vector3[][] = [];
  for (let i = 0; i <= columns; i++) {
    const column: Vector3[] = [];
    for (let skin = 0; skin <= LAST_SKIN; skin++) {
      column.push(wave.sample(start + i * STEP_U, skin, point).position.clone());
    }
    grid.push(column);
  }
  // The feet touch the water: only what stands well before the target counts.
  const reach = from.distanceTo(to) - 0.4;
  ray.origin.copy(from);
  ray.direction.copy(to).sub(from).normalize();
  for (let i = 0; i < columns; i++) {
    for (let skin = 0; skin < LAST_SKIN; skin++) {
      const [a, b, c, d] = [
        grid[i][skin],
        grid[i + 1][skin],
        grid[i][skin + 1],
        grid[i + 1][skin + 1],
      ];
      for (const [p, q, r] of [
        [a, b, c],
        [b, d, c],
      ]) {
        if (ray.intersectTriangle(p, q, r, false, hit) && hit.distanceTo(from) < reach) return true;
      }
    }
  }
  return false;
}
