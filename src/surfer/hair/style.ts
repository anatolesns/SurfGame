import { Vector3 } from 'three';
import type { Field, Frame, Triple } from '@src/surfer/body/field';
import type { Influences } from '@src/surfer/body/skinWeights';

// Where hair grows.
export interface HairPlace {
  // The whole body, and the same without the ears.
  body: Field;
  scalp: Field;
  frames: readonly Frame[];
  size: number;
}

// Direction from the middle of the head, in degrees: azimuth from the face toward the left ear.
export function toward(azimuth: number, elevation: number): Vector3 {
  const a = (azimuth * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

export function rigid(bone: number): Influences {
  return { bones: [bone, 0, 0, 0], weights: [1, 0, 0, 0] };
}

export function between(from: number, to: number, k: number): Influences {
  return { bones: [from, to, 0, 0], weights: [1 - k, k, 0, 0] };
}

export function mix(stops: readonly Triple[], t: number): Triple {
  const position = Math.min(Math.max(t, 0), 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(position));
  const k = position - i;
  const [a, b] = [stops[i], stops[i + 1]];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function shade([r, g, b]: Triple, amount: number): Triple {
  return [r * amount, g * amount, b * amount];
}
