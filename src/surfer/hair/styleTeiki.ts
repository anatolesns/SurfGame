import { Vector3 } from 'three';
import { createRandom } from '@src/core/random';
import { lerp, smoothstep } from '@src/core/math';
import type { Triple } from '@src/surfer/body/field';
import type { SkinBuffer } from '@src/surfer/body/skinBuffer';
import { BONE } from '@src/surfer/skeleton';
import { addCap, type Hairline } from './cap';
import { addLock, layLock, type Lock } from './lock';
import { between, type HairPlace, mix, rigid, shade, toward } from './style';

export const TEIKI_HAIRLINE: Hairline = [
  [0, 0.071],
  [24, 0.072],
  [44, 0.062],
  [60, 0.03],
  [76, -0.006],
  [86, 0.004],
  [100, 0.012],
  [118, -0.028],
  [140, -0.066],
  [180, -0.076],
];

// Linear colors, from the roots to the tips bleached by sun and salt.
const STRAND: readonly Triple[] = [
  [0.045, 0.018, 0.008],
  [0.12, 0.047, 0.015],
  [0.29, 0.122, 0.035],
  [0.54, 0.265, 0.085],
];

interface Row {
  count: number;
  azimuths: readonly [from: number, to: number];
  elevation: number;
  // Combed from the front to the back, and from the crown to the sides.
  back: number;
  out: number;
  gravity: number;
  length: number;
  width: number;
  lift: readonly [number, number];
}

// From the nape up, so that each row covers the roots of the one below.
const ROWS: readonly Row[] = [
  {
    count: 10,
    azimuths: [112, 248],
    elevation: -14,
    back: 0.1,
    out: 0,
    gravity: 2.4,
    length: 0.1,
    width: 0.0145,
    lift: [0.004, 0.009],
  },
  {
    count: 13,
    azimuths: [82, 278],
    elevation: 14,
    back: 0.3,
    out: 0,
    gravity: 2.1,
    length: 0.145,
    width: 0.0155,
    lift: [0.009, 0.01],
  },
  {
    count: 12,
    azimuths: [64, 296],
    elevation: 40,
    back: 0.55,
    out: 0.2,
    gravity: 1.9,
    length: 0.175,
    width: 0.017,
    lift: [0.013, 0.014],
  },
  {
    count: 9,
    azimuths: [30, 330],
    elevation: 68,
    back: 0.9,
    out: 0.5,
    gravity: 1.6,
    length: 0.19,
    width: 0.018,
    lift: [0.017, 0.017],
  },
];

// Front locks, pushed back on both sides of a parting. Azimuths in degrees.
const FRONT = { count: 13, reach: 60, parting: -9 };
// Strands that fall back on the forehead and the temples.
const LOOSE: readonly { azimuth: number; side: number; length: number }[] = [
  { azimuth: 24, side: 1.1, length: 0.1 },
  { azimuth: 42, side: 0.7, length: 0.12 },
  { azimuth: -31, side: -1.1, length: 0.095 },
  { azimuth: -47, side: -0.7, length: 0.125 },
];

// Shoulder-free surfer cut: wavy, wet, pushed back from the forehead.
export function growTeikiHair(buffer: SkinBuffer, { body, scalp, frames, size }: HairPlace): void {
  const skull = frames[BONE.hair];
  const random = createRandom(23);
  const jitter = (amount: number) => (random() - 0.5) * 2 * amount;
  addCap(buffer, scalp, skull, {
    line: TEIKI_HAIRLINE,
    size,
    thickness: 0.009,
    rise: 0.024,
    pole: new Vector3(0, 1, 0),
    relief: (around) => 0.0011 * Math.sin(around * 10),
    color: (around, _, edge) => mix(STRAND, 0.1 + 0.2 * edge + 0.05 * Math.sin(around * 10)),
    influences: rigid(BONE.head),
    columns: 40,
    rows: 8,
  });

  const middle = skull.position.clone().add(new Vector3(0, 0.02 * size, -0.01 * size));
  const rootAt = (direction: Vector3, lift: number) => {
    const point = middle.clone().addScaledVector(direction, 0.06 * size);
    for (let i = 0; i < 24; i++) {
      point.addScaledVector(direction, lift - body(point.x, point.y, point.z));
    }
    return point;
  };
  const grow = (lock: Lock, tone: number, columns = 5, steps = 7) => {
    addLock(buffer, layLock(lock, body, steps), lock, {
      columns,
      roughness: 1,
      mass: 0.6,
      influences: (t) => between(BONE.head, BONE.hair, 0.85 * smoothstep(0.25, 1, t)),
      color: (t, face) => {
        const bleached = mix(STRAND, 0.12 + 0.86 * t ** 1.15 + tone);
        return shade(bleached, 0.42 + 0.58 * face);
      },
    });
  };

  // Neighbours undulate together.
  const waveAt = (azimuth: number): Lock['wave'] => [
    0.0095 * size * (1 + jitter(0.3)),
    1.7 + jitter(0.2),
    azimuth * 0.045 + jitter(0.7),
  ];
  for (const row of ROWS) {
    const [from, to] = row.azimuths;
    for (let i = 0; i < row.count; i++) {
      const azimuth = from + ((to - from) * (i + 0.5)) / row.count + jitter(5);
      const direction = toward(azimuth, row.elevation + jitter(5));
      const lift: Lock['lift'] = [row.lift[0], row.lift[1] + jitter(0.005)];
      // Hair of the temples goes behind the ears.
      const back = row.back + 1.3 * smoothstep(-0.55, 0.35, direction.z);
      const lock: Lock = {
        root: rootAt(direction, lift[0]),
        comb: new Vector3(direction.x * row.out, -0.5, -back),
        gravity: row.gravity,
        length: row.length * size * (1 + jitter(0.22)),
        width: row.width * size * (1 + jitter(0.15)),
        thickness: 0.007 * size,
        lift,
        wave: waveAt(azimuth),
      };
      grow(lock, jitter(0.1), 5, row === ROWS[0] ? 5 : 7);
      if (i % 2 === 0) continue;
      // Loose strand, thinner, longer and lighter.
      grow(
        {
          ...lock,
          root: rootAt(toward(azimuth + 6, row.elevation + 6), lift[0] + 0.004),
          length: lock.length * 1.12,
          width: 0.0058 * size,
          thickness: 0.0045 * size,
          lift: [lift[0] + 0.006, lift[1] + 0.007],
          wave: waveAt(azimuth + 12),
        },
        0.18 + jitter(0.1),
        3,
      );
    }
  }
  for (let i = 0; i < FRONT.count; i++) {
    const spread = ((i + 0.5) / FRONT.count) * 2 - 1;
    const edge = Math.abs(spread);
    const azimuth = FRONT.reach * spread + FRONT.parting * (1 - edge);
    const lift = lerp(0.024, 0.008, edge) + jitter(0.003);
    const lock: Lock = {
      root: rootAt(toward(azimuth, 38 - Math.abs(azimuth) * 0.24), 0.003),
      comb: new Vector3(0.95 * spread + 0.12 * Math.sign(spread), 1.45, -1),
      gravity: 2.7,
      length: lerp(0.195, 0.125, edge) * size * (1 + jitter(0.1)),
      width: 0.0148 * size,
      thickness: 0.0085 * size,
      lift: [0.004, lift],
      wave: waveAt(azimuth),
    };
    // Sun and salt bleach the front most.
    grow(lock, 0.1 + (i % 2) * 0.12 + jitter(0.05));
    if (i % 2 === 0) continue;
    grow(
      {
        ...lock,
        root: rootAt(toward(azimuth + 5, 45 - Math.abs(azimuth) * 0.24), 0.009),
        length: lock.length * 1.1,
        width: 0.0055 * size,
        thickness: 0.0045 * size,
        lift: [0.009, lift + 0.007],
        wave: waveAt(azimuth + 20),
      },
      0.3 + jitter(0.08),
      3,
    );
  }
  for (const { azimuth, side, length } of LOOSE) {
    grow(
      {
        root: rootAt(toward(azimuth, 46 - Math.abs(azimuth) * 0.2), 0.008),
        comb: new Vector3(side, 0.35, 1),
        gravity: 6,
        length: length * size,
        width: 0.0042 * size,
        thickness: 0.0034 * size,
        lift: [0.008, 0.006],
        wave: [0.006 * size, 1.3, azimuth],
      },
      0.26 + jitter(0.1),
      3,
    );
  }
}
