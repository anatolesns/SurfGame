import { Vector3 } from 'three';
import { smoothstep } from '@src/core/math';
import { createRandom } from '@src/core/random';
import type { Frame, Triple } from '@src/surfer/body/field';
import type { SkinBuffer } from '@src/surfer/body/skinBuffer';
import type { Influences } from '@src/surfer/body/skinWeights';
import { BONE, TAIL_BONES, TAIL_STEP } from '@src/surfer/skeleton';
import { addCap, type Hairline } from './cap';
import { addLock, layLock, type Lock, type LockPoint } from './lock';
import { between, type HairPlace, mix, rigid, shade, toward } from './style';

export const MAEVA_HAIRLINE: Hairline = [
  [0, 0.069],
  [24, 0.068],
  [44, 0.056],
  [60, 0.03],
  [73, -0.002],
  [85, 0.013],
  [101, 0.012],
  [117, -0.024],
  [140, -0.06],
  [180, -0.072],
];

const STRAND: readonly Triple[] = [
  [0.022, 0.0095, 0.0055],
  [0.06, 0.024, 0.011],
  [0.15, 0.058, 0.021],
  [0.33, 0.14, 0.046],
];

const LOCKS = 13;
const STEPS = 11;

// Center line of the ponytail, `t` from the tie to the tips.
function tailAt(tail: readonly Frame[], t: number, out: Vector3): Vector3 {
  const position = Math.min(t, 0.9999) * TAIL_BONES;
  const bone = Math.floor(position);
  const { position: start, rotation } = tail[bone];
  return out
    .set(0, (bone - position) * TAIL_STEP, 0)
    .applyQuaternion(rotation)
    .add(start);
}

function tailInfluences(t: number): Influences {
  const position = Math.min(t, 0.9999) * TAIL_BONES;
  const bone = Math.floor(position);
  const k = position - bone;
  if (k > 0.5 && bone < TAIL_BONES - 1) {
    return between(BONE.tail + bone, BONE.tail + bone + 1, k - 0.5);
  }
  if (k <= 0.5 && bone > 0) return between(BONE.tail + bone, BONE.tail + bone - 1, 0.5 - k);
  return rigid(BONE.tail + bone);
}

function addTie(buffer: SkinBuffer, { position, rotation }: Frame, size: number): void {
  const columns = 12;
  const rows = 5;
  const normal = new Vector3();
  const point = new Vector3();
  const rings = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => {
      const angle = (column / columns) * Math.PI * 2;
      const bulge = (row / (rows - 1)) * Math.PI;
      const out = Math.sin(bulge);
      normal.set(Math.cos(angle) * out, Math.cos(bulge), Math.sin(angle) * out);
      const radius = (0.0165 + 0.0065 * out) * size;
      point.set(
        Math.cos(angle) * radius,
        -0.006 + 0.0095 * Math.cos(bulge),
        Math.sin(angle) * radius,
      );
      return buffer.push({
        position: point.applyQuaternion(rotation).add(position),
        normal: normal.applyQuaternion(rotation).normalize(),
        uv: [0, 0],
        color: [0.8, 0.14, 0.06],
        finish: [1.3, 0.8],
        influences: rigid(BONE.tail),
      });
    }),
  );
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns; column++) {
      const next = (column + 1) % columns;
      const [a, b] = [rings[row][column], rings[row][next]];
      const [c, d] = [rings[row + 1][column], rings[row + 1][next]];
      buffer.triangle(a, b, c);
      buffer.triangle(b, d, c);
    }
  }
}

// Combed back into a long ponytail, with a few strands freed by the sea.
export function growMaevaHair(buffer: SkinBuffer, { body, scalp, frames, size }: HairPlace): void {
  const random = createRandom(41);
  const jitter = (amount: number) => (random() - 0.5) * 2 * amount;
  const skull = frames[BONE.hair];
  const tail = frames.slice(BONE.tail, BONE.tail + TAIL_BONES);
  const middle = skull.position.clone().add(new Vector3(0, 0.02 * size, -0.01 * size));
  const knot = tail[0].position.clone().sub(middle).normalize();

  // Grooves of the comb converge on the tie.
  const groove = (around: number, away: number) =>
    Math.sin(around * 15 + 1.4 * Math.sin(around * 4)) * smoothstep(0.25, 0.8, away);
  addCap(buffer, scalp, skull, {
    line: MAEVA_HAIRLINE,
    size,
    thickness: 0.0095,
    rise: 0.034,
    pole: knot,
    relief: (around, away) => 0.0013 * groove(around, away) + 0.007 * smoothstep(0.7, 0.1, away),
    color: (around, away, edge) => mix(STRAND, 0.13 + 0.2 * edge + 0.12 * groove(around, away)),
    influences: rigid(BONE.head),
    columns: 60,
    rows: 12,
  });
  addTie(buffer, tail[0], size);

  for (let i = 0; i < LOCKS; i++) {
    // One lock in the middle, the others around it.
    const angle = i * 2.4;
    const spread = i === 0 ? 0 : 0.45 + 0.55 * Math.sqrt(i / LOCKS);
    const length = 0.82 + 0.18 * random();
    const points = Array.from({ length: STEPS }, (_, step): LockPoint => {
      const t = (step / (STEPS - 1)) * length;
      const swell = 0.011 + 0.021 * smoothstep(0, 0.3, t) * (1 - 0.45 * smoothstep(0.55, 1, t));
      const { rotation } = tail[Math.min(TAIL_BONES - 1, Math.floor(t * TAIL_BONES))];
      const normal = new Vector3(Math.cos(angle), 0, Math.sin(angle)).applyQuaternion(rotation);
      const center = tailAt(tail, t, new Vector3()).addScaledVector(normal, spread * swell * size);
      return { center, normal };
    });
    const lock: Lock = {
      root: points[0].center,
      comb: new Vector3(),
      gravity: 0,
      length,
      width: 0.0165 * size * (1 + jitter(0.15)),
      thickness: 0.0105 * size,
      lift: [0, 0],
      wave: [0.008 * size, 2 + jitter(0.2), angle * 0.35 + jitter(0.5)],
    };
    const tone = jitter(0.12);
    addLock(buffer, points, lock, {
      columns: 5,
      roughness: 0.9,
      mass: 0.45,
      influences: (t) => tailInfluences(t * length),
      color: (t, face) => shade(mix(STRAND, 0.22 + 0.68 * t ** 1.2 + tone), 0.5 + 0.5 * face),
    });
  }

  for (const [azimuth, length, wave] of [
    [66, 0.15, 0.4],
    [-67, 0.13, 2.2],
    [54, 0.1, 1.5],
    [-52, 0.115, 3.6],
  ]) {
    const direction = toward(azimuth, 12);
    const root = middle.clone().addScaledVector(direction, 0.06 * size);
    for (let i = 0; i < 24; i++) {
      root.addScaledVector(direction, 0.004 - body(root.x, root.y, root.z));
    }
    const lock: Lock = {
      root,
      comb: new Vector3(direction.x * 0.4, -0.7, -0.15),
      gravity: 1.6,
      length: length * size,
      width: 0.005 * size,
      thickness: 0.0035 * size,
      lift: [0.003, 0.011],
      wave: [0.007 * size, 1.2, wave],
    };
    addLock(buffer, layLock(lock, body, 7), lock, {
      columns: 3,
      roughness: 0.9,
      mass: 0.4,
      influences: (t) => between(BONE.head, BONE.hair, 0.9 * smoothstep(0.1, 1, t)),
      color: (t) => mix(STRAND, 0.3 + 0.5 * t),
    });
  }
}
