export interface ErosionField {
  // The grid wraps along columns; row 0 is the shore.
  columns: number;
  rows: number;
  height: Float32Array;
  // True position of every node, so that valleys do not follow the grid axes.
  x: Float32Array;
  z: Float32Array;
  period: number;
}

export interface ErosionSettings {
  steps: number;
  // Meters added per step.
  uplift: Float32Array;
  // Stream power coefficient times the time step.
  strength: Float32Array;
  maxSlope: number;
  // Nodes with a value of 1 are base level and never move.
  fixed: Uint8Array;
}

const NEIGHBORS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

// Stream power erosion, solved implicitly from the sea up (Braun and Willett, 2013). It carves
// branching valleys and leaves the razor crests that no sum of noises can give.
export function erode(field: ErosionField, settings: ErosionSettings): void {
  const { columns, rows, height, x, z, period } = field;
  const { steps, uplift, strength, maxSlope, fixed } = settings;
  const count = columns * rows;
  const neighbor = new Int32Array(count * 8).fill(-1);
  const inverse = new Float32Array(count * 8);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const node = row * columns + column;
      for (let k = 0; k < 8; k++) {
        const r = row + NEIGHBORS[k][1];
        if (r < 0 || r >= rows) continue;
        const c = (column + NEIGHBORS[k][0] + columns) % columns;
        const other = r * columns + c;
        let dx = Math.abs(x[other] - x[node]);
        if (dx > period / 2) dx = period - dx;
        neighbor[node * 8 + k] = other;
        inverse[node * 8 + k] = 1 / Math.hypot(dx, z[other] - z[node]);
      }
    }
  }

  const receiver = new Int32Array(count);
  const slopeScale = new Float32Array(count);
  const firstDonor = new Int32Array(count + 1);
  const cursor = new Int32Array(count);
  const donors = new Int32Array(count);
  const order = new Int32Array(count);
  const area = new Float32Array(count);
  const cellArea = (period / columns) ** 2;

  for (let step = 0; step < steps; step++) {
    firstDonor.fill(0);
    for (let node = 0; node < count; node++) {
      let steepest = 0;
      let target = node;
      let scale = 0;
      if (fixed[node] === 0) {
        const h = height[node];
        for (let k = node * 8, end = k + 8; k < end; k++) {
          const other = neighbor[k];
          if (other < 0) continue;
          const slope = (h - height[other]) * inverse[k];
          if (slope > steepest) {
            steepest = slope;
            target = other;
            scale = inverse[k];
          }
        }
      }
      receiver[node] = target;
      slopeScale[node] = scale;
      if (target !== node) firstDonor[target + 1]++;
    }
    for (let node = 0; node < count; node++) firstDonor[node + 1] += firstDonor[node];
    cursor.set(firstDonor.subarray(0, count));
    for (let node = 0; node < count; node++) {
      if (receiver[node] !== node) donors[cursor[receiver[node]]++] = node;
    }
    // Breadth-first from the outlets: every node comes after its receiver.
    let size = 0;
    for (let node = 0; node < count; node++) if (receiver[node] === node) order[size++] = node;
    for (let head = 0; head < size; head++) {
      const node = order[head];
      for (let k = firstDonor[node]; k < firstDonor[node + 1]; k++) order[size++] = donors[k];
    }
    area.fill(cellArea);
    for (let k = size - 1; k >= 0; k--) {
      const node = order[k];
      if (receiver[node] !== node) area[receiver[node]] += area[node];
    }
    for (let k = 0; k < size; k++) {
      const node = order[k];
      if (fixed[node] === 1) continue;
      const raised = height[node] + uplift[node];
      const target = receiver[node];
      if (target === node) {
        height[node] = raised;
        continue;
      }
      const factor = strength[node] * Math.sqrt(area[node]) * slopeScale[node];
      const carved = (raised + factor * height[target]) / (1 + factor);
      height[node] = Math.min(carved, height[target] + maxSlope / slopeScale[node]);
    }
  }
}
