import { Vector3 } from 'three';
import { lerp, smoothstep } from '@src/core/math';
import type { Field, Frame, Triple } from '@src/surfer/body/field';
import type { SkinBuffer } from '@src/surfer/body/skinBuffer';
import type { Influences } from '@src/surfer/body/skinWeights';
import { castGrid, exitDistance } from '@src/surfer/body/surface';

// Height of the hairline above the eyes, by azimuth in degrees from the face, for a standard head.
export type Hairline = readonly (readonly [azimuth: number, height: number])[];

export function hairlineAt(line: Hairline, azimuth: number): number {
  const angle = Math.abs(azimuth);
  const next = line.findIndex(([at]) => at >= angle);
  if (next <= 0) return line[next === 0 ? 0 : line.length - 1][1];
  const [from, low] = line[next - 1];
  const [to, high] = line[next];
  return lerp(low, high, smoothstep(from, to, angle));
}

export interface CapOptions {
  line: Hairline;
  size: number;
  thickness: number;
  // Distance over which the hair reaches this thickness above the hairline.
  rise: number;
  // Direction in which all the hair converges, from the middle of the head.
  pole: Vector3;
  // Relief added to the thickness, by angles in radians around the pole and away from it.
  relief: (around: number, away: number) => number;
  color: (around: number, away: number, edge: number) => Triple;
  influences: Influences;
  columns: number;
  rows: number;
}

const MIDDLE = new Vector3(0, 0.02, -0.01);

// Shell of hair over the skull, combed toward its pole. It dips under the skin along the hairline.
export function addCap(buffer: SkinBuffer, scalp: Field, skull: Frame, options: CapOptions): void {
  const { line, size, thickness, rise, pole, relief, color, influences, columns, rows } = options;
  const right = new Vector3(1, 0, 0);
  const forward = new Vector3().crossVectors(right, pole);
  const offset = new Vector3();
  const above = ({ x, y, z }: Vector3) => y - hairlineAt(line, (Math.atan2(x, z) * 180) / Math.PI);
  const angles = (point: Vector3) => {
    offset.copy(point).sub(MIDDLE).normalize();
    return {
      around: Math.atan2(offset.dot(right), offset.dot(forward)),
      away: Math.acos(Math.min(1, offset.dot(pole))),
    };
  };
  const aim = (column: number, away: number, out: Vector3) => {
    const around = (column / columns) * Math.PI * 2;
    return out
      .copy(pole)
      .multiplyScalar(Math.cos(away))
      .addScaledVector(forward, Math.sin(away) * Math.cos(around))
      .addScaledVector(right, Math.sin(away) * Math.sin(around));
  };
  const middle = MIDDLE.clone().multiplyScalar(size).add(skull.position);
  // Angle at which each column leaves the hair, found by halving.
  const ends = Array.from({ length: columns }, (_, column) => {
    let [inside, outside] = [0.4, 2.7];
    for (let i = 0; i < 9; i++) {
      const away = (inside + outside) / 2;
      aim(column, away, offset);
      offset.multiplyScalar(exitDistance(scalp, middle, offset) / size).add(MIDDLE);
      if (above(offset) > -0.007) inside = away;
      else outside = away;
    }
    return outside;
  });

  const local = new Vector3();
  const shell: Field = (x, y, z) => {
    local.set(x, y, z).sub(skull.position).divideScalar(size);
    const edge = smoothstep(-0.003, rise, above(local));
    const { around, away } = angles(local);
    return scalp(x, y, z) - lerp(-0.004, thickness + relief(around, away), edge) * size;
  };
  const surface = castGrid(shell, {
    rows,
    columns,
    wrap: true,
    ray(row, column, origin, direction) {
      origin.copy(middle);
      aim(column, lerp(0.05, ends[column], (row / (rows - 1)) ** 0.9), direction);
    },
  });
  const position = new Vector3();
  const first = Array.from({ length: surface.positions.length / 3 }, (_, i) => {
    position.fromArray(surface.positions, i * 3);
    local.copy(position).sub(skull.position).divideScalar(size);
    const edge = smoothstep(-0.003, rise, above(local));
    const { around, away } = angles(local);
    return buffer.push({
      position,
      normal: new Vector3().fromArray(surface.normals, i * 3),
      uv: [0, 0],
      color: color(around, away, edge),
      finish: [1.1, 0.8],
      influences,
    });
  })[0];
  for (let i = 0; i < surface.indices.length; i += 3) {
    const [a, b, c] = surface.indices.slice(i, i + 3);
    buffer.triangle(first + a, first + b, first + c);
  }
}
