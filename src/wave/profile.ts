// Cross-section of a plunging wave, from open swell to spent foam.
// Lengths are in wave heights: z grows toward the open sea, y is up, the still water level is 0.
// Each keyframe holds the same 20 landmarks, in order along the water skin:
// 0-3 flat water and trough, 4-11 face then ceiling of the barrel, 12 tip of the lip,
// 13-15 top of the lip and crest, 16-19 back of the wave.
type Point = readonly [z: number, y: number];

export const PROFILE = {
  landmarks: 20,
  trough: 3,
  tip: 12,
  phases: 13,
  rowsPerPhase: 8,
  columnsPerSpan: 16,
} as const;

// Named phases: rows of the table, in the order a slice of water lives them.
export const PHASE = {
  swell: 0,
  shoulder: 1,
  steep: 2,
  feathering: 3,
  throwing: 4,
  pitching: 5,
  landing: 6,
  barrel: 7,
  closing: 8,
  collapsed: 9,
  bore: 10,
  spent: 11,
  flat: 12,
} as const;

// The hollow is close to an ellipse leaning at 45 degrees along the fall of the lip (New, 1983).
const CAVITY = { z: -0.45, y: 0.38, major: 0.56, minor: 0.36 };

function cavityPoint(degrees: number, scale = 1, dz = 0, dy = 0): Point {
  const angle = (degrees * Math.PI) / 180;
  const along = CAVITY.major * Math.cos(angle) * Math.SQRT1_2 * scale;
  const across = CAVITY.minor * Math.sin(angle) * Math.SQRT1_2 * scale;
  return [CAVITY.z + dz - along - across, CAVITY.y + dy - along + across];
}

// Point of the lip's upper skin, `thickness` away from the hollow.
function lipTop(degrees: number, thickness: number): Point {
  const [z, y] = cavityPoint(degrees);
  const [z2, y2] = cavityPoint(degrees - 1);
  const length = Math.hypot(z2 - z, y2 - y);
  return [z + (-(y2 - y) / length) * -thickness, y + ((z2 - z) / length) * -thickness];
}

function cavityArc(from: number, to: number, scale = 1, dz = 0, dy = 0): Point[] {
  return Array.from({ length: 8 }, (_, i) =>
    cavityPoint(from + ((to - from) * i) / 7, scale, dz, dy),
  );
}

// prettier-ignore
const KEYFRAMES: readonly (readonly Point[])[] = [
  // swell
  [
    [-4.2, 0], [-3.1, 0], [-2.25, -0.015], [-1.65, -0.015],
    [-1.25, 0.02], [-0.95, 0.09], [-0.7, 0.18], [-0.5, 0.27],
    [-0.34, 0.34], [-0.22, 0.385], [-0.13, 0.41], [-0.06, 0.425],
    [0, 0.43], [0.06, 0.43], [0.15, 0.425], [0.32, 0.4],
    [0.7, 0.32], [1.3, 0.18], [2.4, 0.06], [4.6, 0],
  ],
  // shoulder
  [
    [-4.2, 0], [-3, 0], [-2.05, -0.03], [-1.42, -0.065],
    [-1.03, -0.03], [-0.75, 0.075], [-0.54, 0.21], [-0.38, 0.36],
    [-0.255, 0.49], [-0.165, 0.58], [-0.1, 0.635], [-0.05, 0.665],
    [0, 0.68], [0.05, 0.685], [0.12, 0.68], [0.26, 0.65],
    [0.62, 0.53], [1.18, 0.31], [2.2, 0.1], [4.6, 0],
  ],
  // steep
  [
    [-4.2, 0], [-2.95, -0.005], [-1.92, -0.045], [-1.26, -0.088],
    [-0.88, -0.06], [-0.6, 0.05], [-0.385, 0.24], [-0.235, 0.46],
    [-0.14, 0.65], [-0.085, 0.78], [-0.05, 0.86], [-0.025, 0.905],
    [0, 0.93], [0.03, 0.937], [0.08, 0.93], [0.19, 0.89],
    [0.52, 0.72], [1.08, 0.42], [2.05, 0.14], [4.6, 0],
  ],
  // feathering
  [
    [-4.2, 0], [-2.95, -0.01], [-1.88, -0.05], [-1.17, -0.09],
    cavityPoint(-20), cavityPoint(-58), cavityPoint(-96), cavityPoint(-128),
    cavityPoint(-153), [-0.03, 0.76], [-0.06, 0.85], [-0.092, 0.92],
    [-0.112, 0.968], [-0.065, 0.995], [0.03, 1], [0.17, 0.965],
    [0.52, 0.78], [1.08, 0.46], [2.05, 0.15], [4.6, 0],
  ],
  // throwing
  [
    [-4.2, 0], [-2.95, -0.01], [-1.88, -0.05], [-1.17, -0.09],
    ...cavityArc(-20, -217),
    [-0.4, 0.872], [-0.32, 0.945], [-0.14, 1.012], [0.12, 0.985],
    [0.5, 0.79], [1.08, 0.46], [2.05, 0.15], [4.6, 0],
  ],
  // pitching
  [
    [-4.2, 0], [-2.95, -0.01], [-1.88, -0.05], [-1.17, -0.09],
    ...cavityArc(-20, -268),
    cavityPoint(-283), lipTop(-272, 0.052), lipTop(-243, 0.1), [-0.06, 1.0],
    [0.42, 0.83], [1.02, 0.49], [2.02, 0.16], [4.6, 0],
  ],
  // landing
  [
    [-4.2, 0], [-2.95, -0.01], [-1.88, -0.05], [-1.17, -0.09],
    ...cavityArc(-20, -326),
    cavityPoint(-346), lipTop(-326, 0.05), lipTop(-283, 0.075), lipTop(-232, 0.13),
    [0.12, 0.975], [0.85, 0.58], [1.95, 0.18], [4.6, 0],
  ],
  // barrel
  [
    [-4.2, 0], [-2.95, -0.01], [-1.92, -0.05], [-1.2, -0.09],
    ...cavityArc(-20, -340),
    [-1.3, -0.13], [-1.27, 0.12], [-1.02, 0.5], [-0.6, 0.86],
    [0.04, 0.985], [0.75, 0.63], [1.9, 0.19], [4.6, 0],
  ],
  // closing
  [
    [-4.2, 0], [-2.95, -0.01], [-2, -0.05], [-1.35, -0.1],
    ...cavityArc(-20, -340, 0.66, 0.02, -0.12),
    [-1.52, -0.14], [-1.52, 0.17], [-1.22, 0.52], [-0.72, 0.77],
    [-0.04, 0.87], [0.7, 0.6], [1.9, 0.19], [4.6, 0],
  ],
  // collapsed
  [
    [-4.2, 0], [-2.95, -0.01], [-2.1, -0.05], [-1.5, -0.12],
    ...cavityArc(-20, -340, 0.2, -0.1, -0.52),
    [-1.72, -0.16], [-1.76, 0.13], [-1.44, 0.41], [-0.87, 0.58],
    [-0.1, 0.63], [0.7, 0.46], [1.95, 0.15], [4.6, 0],
  ],
  // bore
  [
    [-4.2, 0], [-2.95, -0.01], [-2.2, -0.05], [-1.6, -0.12],
    ...cavityArc(-20, -340, 0.15, -0.1, -0.55),
    [-1.85, -0.14], [-1.9, 0.08], [-1.55, 0.26], [-0.92, 0.36],
    [-0.1, 0.38], [0.75, 0.29], [2.05, 0.1], [4.6, 0],
  ],
  // spent
  [
    [-4.2, 0], [-3, -0.02], [-2.4, -0.06], [-1.7, -0.13],
    ...cavityArc(-20, -340, 0.12, -0.1, -0.58),
    [-2.05, -0.11], [-2.1, 0.03], [-1.65, 0.12], [-0.95, 0.17],
    [0, 0.18], [0.85, 0.14], [2.2, 0.05], [4.6, 0],
  ],
  // flat
  [
    [-4.2, 0], [-3.1, -0.03], [-2.5, -0.07], [-1.7, -0.14],
    ...cavityArc(-20, -340, 0.1, -0.1, -0.6),
    [-2.3, -0.09], [-2.35, -0.01], [-1.75, 0.025], [-0.95, 0.04],
    [0, 0.045], [0.95, 0.035], [2.3, 0.015], [4.6, 0],
  ],
];

export interface ProfileTable {
  rows: number;
  columns: number;
  // Per sample: z, y, thickness of water behind the skin, coordinate along the skin.
  data: Float32Array<ArrayBuffer>;
}

function catmullRom(a: number, b: number, c: number, d: number, k: number): number {
  const k2 = k * k;
  const k3 = k2 * k;
  return (
    0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k2 + (3 * b - a - 3 * c + d) * k3)
  );
}

function splineAt(values: readonly number[], position: number): number {
  const last = values.length - 1;
  const i = Math.min(last - 1, Math.floor(position));
  return catmullRom(
    values[Math.max(0, i - 1)],
    values[i],
    values[i + 1],
    values[Math.min(last, i + 2)],
    position - i,
  );
}

function distanceToPolyline(z: number, y: number, line: Float32Array, from: number, to: number) {
  let best = Infinity;
  for (let i = from; i < to; i++) {
    const az = line[i * 2];
    const ay = line[i * 2 + 1];
    const bz = line[i * 2 + 2] - az;
    const by = line[i * 2 + 3] - ay;
    const lengthSquared = bz * bz + by * by || 1e-9;
    const k = Math.min(1, Math.max(0, ((z - az) * bz + (y - ay) * by) / lengthSquared));
    best = Math.min(best, Math.hypot(z - az - bz * k, y - ay - by * k));
  }
  return best;
}

export function buildProfileTable(): ProfileTable {
  const rows = (PROFILE.phases - 1) * PROFILE.rowsPerPhase + 1;
  const columns = (PROFILE.landmarks - 1) * PROFILE.columnsPerSpan + 1;
  const tipColumn = PROFILE.tip * PROFILE.columnsPerSpan;
  const data = new Float32Array(rows * columns * 4);
  const line = new Float32Array(columns * 2);

  for (let row = 0; row < rows; row++) {
    const phase = row / PROFILE.rowsPerPhase;
    const landmarks = Array.from({ length: PROFILE.landmarks }, (_, i) =>
      [0, 1].map((axis) =>
        splineAt(
          KEYFRAMES.map((frame) => frame[i][axis]),
          phase,
        ),
      ),
    );
    const zs = landmarks.map((p) => p[0]);
    const ys = landmarks.map((p) => p[1]);
    for (let column = 0; column < columns; column++) {
      line[column * 2] = splineAt(zs, column / PROFILE.columnsPerSpan);
      line[column * 2 + 1] = splineAt(ys, column / PROFILE.columnsPerSpan);
    }

    // Measured from the flat ends so both sides stay continuous while the lip grows.
    const along = new Float32Array(columns);
    along[0] = line[0];
    for (let c = 1; c <= tipColumn; c++) along[c] = along[c - 1] + segment(line, c - 1);
    along[columns - 1] = line[(columns - 1) * 2];
    for (let c = columns - 2; c > tipColumn; c--) along[c] = along[c + 1] - segment(line, c);

    for (let column = 0; column < columns; column++) {
      const z = line[column * 2];
      const y = line[column * 2 + 1];
      const thickness =
        column <= tipColumn
          ? distanceToPolyline(z, y, line, tipColumn, columns - 1)
          : distanceToPolyline(z, y, line, 0, tipColumn);
      data.set([z, y, thickness, along[column]], (row * columns + column) * 4);
    }
  }
  return { rows, columns, data };
}

function segment(line: Float32Array, i: number): number {
  return Math.hypot(line[i * 2 + 2] - line[i * 2], line[i * 2 + 3] - line[i * 2 + 1]);
}

// Bilinear read. `skin` is in landmarks (0 to 19), `phase` in PHASE units.
export function sampleProfile(
  table: ProfileTable,
  phase: number,
  skin: number,
  out: Float32Array,
): Float32Array {
  const { rows, columns, data } = table;
  const r = Math.min(rows - 1.001, Math.max(0, phase * PROFILE.rowsPerPhase));
  const c = Math.min(columns - 1.001, Math.max(0, skin * PROFILE.columnsPerSpan));
  const r0 = Math.floor(r);
  const c0 = Math.floor(c);
  const kr = r - r0;
  const kc = c - c0;
  const base = (r0 * columns + c0) * 4;
  const below = base + columns * 4;
  for (let i = 0; i < 4; i++) {
    const top = data[base + i] + (data[base + 4 + i] - data[base + i]) * kc;
    const bottom = data[below + i] + (data[below + 4 + i] - data[below + i]) * kc;
    out[i] = top + (bottom - top) * kr;
  }
  return out;
}
