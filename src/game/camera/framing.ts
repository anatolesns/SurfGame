import { Vector3 } from 'three';
import { clamp } from '@src/core/math';

// Taller screens keep the horizontal view of this shape.
export const NARROWEST = 1.33;

export interface Framing {
  place: Vector3;
  focus: Vector3;
  // Vertical field of view in degrees, for a wide screen.
  fov: number;
  roll: number;
}

export function createFraming(): Framing {
  return { place: new Vector3(), focus: new Vector3(1, 0, 0), fov: 58, roll: 0 };
}

const sight = new Vector3();
const line = new Vector3();

// Turns the view just enough to show someone standing around `chest` from head to toe.
export function keepInView({ place, focus, fov }: Framing, chest: Vector3): void {
  const half = (fov * Math.PI) / 360;
  const reach = line.copy(focus).sub(place).length();
  const size = Math.atan(1.05 / sight.copy(chest).sub(place).length());
  const up = Math.max(0, half * 0.92 - size);
  const side = Math.max(0, Math.atan(Math.tan(half) * NARROWEST) * 0.88 - size);

  const height = Math.atan2(sight.y, Math.hypot(sight.x, sight.z));
  const pitch = clamp(Math.atan2(line.y, Math.hypot(line.x, line.z)), height - up, height + up);
  const bearing = Math.atan2(sight.z, sight.x);
  const yaw = clamp(Math.atan2(line.z, line.x), bearing - side, bearing + side);
  focus.set(
    place.x + reach * Math.cos(pitch) * Math.cos(yaw),
    place.y + reach * Math.sin(pitch),
    place.z + reach * Math.cos(pitch) * Math.sin(yaw),
  );
}
