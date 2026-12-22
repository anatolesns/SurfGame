import { Vector3 } from 'three';
import { lerp } from '@src/core/math';
import type { Field } from './field';
import { castGrid, type Surface } from './surface';

// Edge of a tight garment around a limb or the neck.
export interface Hem {
  // Middle of the band, inside the limb, and way out of the garment.
  center: Vector3;
  axis: Vector3;
  width: number;
}

// Thickness of the band across its width, from the garment (-1) to the skin (1). Meters.
const PROFILE: readonly (readonly [at: number, height: number])[] = [
  [-1, -0.002],
  [-0.88, 0.0032],
  [0.82, 0.0036],
  [1, 0.0022],
  [1.06, -0.0025],
];
const COLUMNS = 24;

function thickness(at: number): number {
  const next = PROFILE.findIndex(([position]) => position >= at);
  if (next <= 0) return PROFILE[next === 0 ? 0 : PROFILE.length - 1][1];
  const [from, low] = PROFILE[next - 1];
  const [to, high] = PROFILE[next];
  return lerp(low, high, (at - from) / (to - from));
}

// Band of thick fabric that rises from the garment and folds back on the skin.
export function hemSurface(body: Field, { center, axis, width }: Hem): Surface {
  const half = width / 2;
  const side = new Vector3(1, 0, 0).projectOnPlane(axis).normalize();
  const front = new Vector3().crossVectors(axis, side);
  const band: Field = (x, y, z) => {
    const along = (x - center.x) * axis.x + (y - center.y) * axis.y + (z - center.z) * axis.z;
    return body(x, y, z) - thickness(along / half);
  };
  return castGrid(band, {
    rows: PROFILE.length,
    columns: COLUMNS,
    wrap: true,
    ray(row, column, origin, direction) {
      origin.copy(center).addScaledVector(axis, PROFILE[row][0] * half);
      const angle = (column / COLUMNS) * Math.PI * 2;
      direction.copy(front).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    },
  });
}
