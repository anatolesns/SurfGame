import { lerp, smoothstep } from '@src/core/math';
import type { VeilBuilder } from './veils';

export interface Ground {
  heightAt(x: number, z: number): number;
}

interface MistBank {
  // Ends of the bank on the map, seen from the sea.
  from: readonly [number, number];
  to: readonly [number, number];
  low: number;
  high: number;
  density: number;
}

// Mist caught in a valley: three upright sheets that fade out before they touch the slopes.
export function addMistBank(veils: VeilBuilder, { heightAt }: Ground, bank: MistBank): void {
  const [x0, z0] = bank.from;
  const [x1, z1] = bank.to;
  const length = Math.hypot(x1 - x0, z1 - z0);
  veils.anchor = (x0 + x1) / 2;
  for (let layer = 0; layer < 3; layer++) {
    const columns = Math.ceil(length / 30) + 1;
    veils.sheet(9, columns, (vertex, row, column) => {
      const s = column / (columns - 1);
      const t = row / 8;
      const bow = Math.sin(Math.PI * s) * length * 0.09;
      const x = lerp(x0, x1, s) - ((z1 - z0) / length) * bow;
      const z = lerp(z0, z1, s) + ((x1 - x0) / length) * bow - layer * 34;
      vertex.position.set(x, lerp(bank.low, bank.high, t) + layer * 9, z);
      vertex.u = s * length + layer * 610;
      vertex.v = vertex.position.y * 1.2 + layer * 240;
      vertex.tone = 0.3;
      vertex.stream = 0;
      vertex.alpha =
        bank.density *
        smoothstep(0, 0.22, s) *
        smoothstep(1, 0.78, s) *
        smoothstep(0, 0.3, t) *
        smoothstep(1, 0.35, t) *
        smoothstep(2, 46, vertex.position.y - heightAt(x, z));
    });
  }
}

interface Puff {
  center: readonly [number, number, number];
  // Half extents, in meters.
  width: number;
  height: number;
  density: number;
}

// Small cloud that always faces the eye: bright and round on top, darker and flat below.
export function addPuff(veils: VeilBuilder, puff: Puff): void {
  const [x, y, z] = puff.center;
  veils.sheet(7, 9, (vertex, row, column) => {
    const px = column / 4 - 1;
    const py = row / 3 - 1;
    vertex.position.set(x, y, z);
    vertex.right = px * puff.width;
    vertex.up = py * puff.height;
    vertex.u = x * 1.7 + z * 2.3 + vertex.right * 1.5;
    vertex.v = y + vertex.up * 2.4;
    vertex.alpha = puff.density * smoothstep(1, 0.15, Math.hypot(px, py < 0 ? py * 1.15 : py));
    vertex.tone = lerp(0.45, 1.2, row / 6);
  });
}

// Lens of cloud hanging on a summit and trailing on the lee side.
export function addCloudCap(
  veils: VeilBuilder,
  [x, y, z]: readonly [number, number, number],
): void {
  veils.anchor = x;
  for (const [dx, dy, dz, width, height, density] of [
    [-30, 26, -120, 190, 46, 0.8],
    [170, 18, -60, 210, 44, 0.85],
    [-60, -18, 70, 150, 42, 0.9],
    [70, -8, 130, 190, 50, 0.95],
    [230, -14, 90, 200, 40, 0.85],
    [400, -30, 60, 190, 28, 0.6],
  ]) {
    addPuff(veils, { center: [x + dx, y + dy, z + dz], width, height, density });
  }
}
