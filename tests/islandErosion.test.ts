import { describe, expect, it } from 'vitest';
import { createRandom } from '@src/core/random';
import { type ErosionField, erode } from '@src/scenery/erosion';
import { blur, localMaximum } from '@src/scenery/gridFilter';

const COLUMNS = 40;
const ROWS = 24;
const CELL = 10;

// Rough slope that rises from the sea.
function slope(): ErosionField {
  const random = createRandom(5);
  const count = COLUMNS * ROWS;
  const row = (node: number) => Math.floor(node / COLUMNS);
  return {
    columns: COLUMNS,
    rows: ROWS,
    period: COLUMNS * CELL,
    x: Float32Array.from({ length: count }, (_, node) => (node % COLUMNS) * CELL),
    z: Float32Array.from({ length: count }, (_, node) => -row(node) * CELL),
    height: Float32Array.from({ length: count }, (_, node) => row(node) * (2 + 6 * random())),
  };
}

function settings(field: ErosionField, steps: number) {
  const { length } = field.height;
  return {
    steps,
    uplift: new Float32Array(length).fill(4),
    strength: new Float32Array(length).fill(0.3),
    maxSlope: 2,
    fixed: new Uint8Array(length).fill(1, 0, COLUMNS),
  };
}

describe('erosion', () => {
  it('never moves the sea level', () => {
    const field = slope();
    const shore = field.height.slice(0, COLUMNS);
    erode(field, settings(field, 20));
    expect(field.height.slice(0, COLUMNS)).toEqual(shore);
  });

  it('carves valleys between crests', () => {
    const field = slope();
    erode(field, settings(field, 60));
    const line = field.height.slice(8 * COLUMNS, 9 * COLUMNS);
    expect(Math.max(...line)).toBeGreaterThan(1.8 * Math.min(...line));
  });

  it('keeps the slopes under their limit', () => {
    const field = slope();
    erode(field, { ...settings(field, 60), maxSlope: 0.5 });
    for (let node = COLUMNS; node < field.height.length; node++) {
      expect(field.height[node] - field.height[node - COLUMNS]).toBeLessThanOrEqual(
        0.5 * CELL * Math.SQRT2 + 4,
      );
    }
  });

  it('drains every node down to the sea', () => {
    const field = slope();
    erode(field, settings(field, 30));
    const { height } = field;
    for (let node = COLUMNS; node < height.length; node++) {
      const column = node % COLUMNS;
      const around = [-1, 0, 1].flatMap((side) =>
        [-1, 0, 1].map(
          (up) => node - column + ((column + side + COLUMNS) % COLUMNS) + up * COLUMNS,
        ),
      );
      const lowest = Math.min(...around.filter((k) => k < height.length).map((k) => height[k]));
      expect(lowest).toBeLessThan(height[node]);
    }
  });

  it('ignores where the grid starts along the coast', () => {
    const field = slope();
    const moved = slope();
    const shifted = (node: number) => node - (node % COLUMNS) + ((node + 7) % COLUMNS);
    field.height.forEach((height, node) => (moved.height[shifted(node)] = height));
    erode(field, settings(field, 20));
    erode(moved, settings(moved, 20));
    field.height.forEach((height, node) => {
      expect(moved.height[shifted(node)]).toBeCloseTo(height, 3);
    });
  });
});

describe('grid filters', () => {
  it('spread a peak through the seam but not through the ends of the rows', () => {
    const peak = new Float32Array(COLUMNS * ROWS);
    peak[0] = 9;
    const spread = localMaximum(peak, COLUMNS, ROWS, 2);
    expect(spread[COLUMNS - 2]).toBe(9);
    expect(spread[2 * COLUMNS + 2]).toBe(9);
    expect(spread[COLUMNS - 3]).toBe(0);
    expect(spread[(ROWS - 1) * COLUMNS]).toBe(0);
  });

  it('keep the total when they blur', () => {
    const peak = new Float32Array(COLUMNS * ROWS);
    peak[12 * COLUMNS] = 25;
    const blurred = blur(peak, COLUMNS, ROWS, 2);
    expect(blurred[12 * COLUMNS]).toBeCloseTo(1, 5);
    expect(blurred.reduce((sum, value) => sum + value, 0)).toBeCloseTo(25, 3);
  });
});
