import { Vector3 } from 'three';
import { clamp } from '@src/core/math';
import type { Frame, Volume } from './field';

// One cross-section of a limb or of the torso, in the axes of its bone.
// along: position on the bone axis. x, z: offset of the section center.
// left (+X), right (-X), front (+Z), back (-Z): distances from that center to the skin.
export type Section = readonly [
  along: number,
  x: number,
  z: number,
  left: number,
  right: number,
  front: number,
  back: number,
];

export interface LoftOptions {
  blend: number;
  // Limbs hang along -Y: `along` is then counted downward from the joint.
  down?: boolean;
  // 0 elliptic sections, 0.5 squarish ones.
  square?: number;
  // Height of the rounded ends.
  caps?: readonly [number, number];
}

const SAMPLES = 96;
const FIELDS = 6;

// Monotone cubic interpolation of every column of the sections: no overshoot between two of them.
function sampleSections(sections: readonly Section[], along: number): number[] {
  const last = sections.length - 1;
  const position = clamp(along, sections[0][0], sections[last][0]);
  let i = 0;
  while (i < last - 1 && sections[i + 1][0] < position) i++;
  const from = sections[i];
  const to = sections[i + 1];
  const width = to[0] - from[0];
  const t = (position - from[0]) / width;
  return Array.from({ length: FIELDS }, (_, f) => {
    const column = f + 1;
    const slope = (j: number) => {
      if (j < 0 || j >= last) return undefined;
      return (
        (sections[j + 1][column] - sections[j][column]) / (sections[j + 1][0] - sections[j][0])
      );
    };
    const tangent = (before: number | undefined, after: number | undefined) => {
      if (before === undefined || after === undefined) return before ?? after ?? 0;
      return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    };
    const inner = slope(i) ?? 0;
    const m0 = tangent(slope(i - 1), inner) * width;
    const m1 = tangent(inner, slope(i + 1)) * width;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * from[column] +
      (t3 - 2 * t2 + t) * m0 +
      (3 * t2 - 2 * t3) * to[column] +
      (t3 - t2) * m1
    );
  });
}

// Volume swept along the Y axis of a frame. Sections are sorted by `along`.
export function loft(frame: Frame, sections: readonly Section[], options: LoftOptions): Volume {
  const start = sections[0][0];
  const end = sections[sections.length - 1][0];
  const table = new Float64Array(SAMPLES * FIELDS);
  let widest = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const row = sampleSections(sections, start + ((end - start) * i) / (SAMPLES - 1));
    table.set(row, i * FIELDS);
    widest = Math.max(
      widest,
      Math.hypot(row[0], row[1]) + Math.max(row[2], row[3], row[4], row[5]),
    );
  }
  const scale = (SAMPLES - 1) / (end - start);
  const [capStart, capEnd] = options.caps ?? [0.02, 0.02];
  const square = options.square ?? 0;
  const u = new Vector3(1, 0, 0).applyQuaternion(frame.rotation);
  const v = new Vector3(0, options.down ? -1 : 1, 0).applyQuaternion(frame.rotation);
  const w = new Vector3(0, 0, 1).applyQuaternion(frame.rotation);
  const { x: ox, y: oy, z: oz } = frame.position;
  const middle = v.clone().multiplyScalar((start + end) / 2);

  return {
    center: middle.add(frame.position),
    bound: Math.hypot((end - start) / 2 + Math.max(capStart, capEnd), widest),
    blend: options.blend,
    carve: false,
    distance(px, py, pz) {
      const dx = px - ox;
      const dy = py - oy;
      const dz = pz - oz;
      const x = dx * u.x + dy * u.y + dz * u.z;
      const y = dx * v.x + dy * v.y + dz * v.z;
      const z = dx * w.x + dy * w.y + dz * w.z;
      let s = (y - start) * scale;
      let over = 0;
      let cap = 1;
      if (s < 0) {
        over = start - y;
        cap = capStart;
        s = 0;
      } else if (s >= SAMPLES - 1) {
        over = y - end;
        cap = capEnd;
        s = SAMPLES - 1.0001;
      }
      const row = s | 0;
      const k = s - row;
      const a = row * FIELDS;
      const b = a + FIELDS;
      const lx = x - (table[a] + (table[b] - table[a]) * k);
      const lz = z - (table[a + 1] + (table[b + 1] - table[a + 1]) * k);
      const side = lx > 0 ? 2 : 3;
      const depth = lz > 0 ? 4 : 5;
      const radiusX = table[a + side] + (table[b + side] - table[a + side]) * k;
      const radiusZ = table[a + depth] + (table[b + depth] - table[a + depth]) * k;
      const nx = (lx / radiusX) ** 2;
      const nz = (lz / radiusZ) ** 2;
      let q2 = nx + nz;
      if (square > 0 && q2 > 0) q2 -= (square * nx * nz) / q2;
      if (over > 0) q2 += (over / cap) ** 2;
      const q = Math.sqrt(q2);
      if (q < 0.05) return -Math.min(radiusX, radiusZ);
      return Math.sqrt(lx * lx + lz * lz + over * over) * (1 - 1 / q);
    },
  };
}
