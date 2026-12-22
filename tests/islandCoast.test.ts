import { describe, expect, it } from 'vitest';
import { COAST_PERIOD, coastBump, coastDelta, coastline } from '@src/scenery/coast';
import { motuLayout } from '@src/scenery/motuLayout';

const abscissas = Array.from({ length: COAST_PERIOD / 10 }, (_, i) => i * 10);

describe('coastline', () => {
  it('stays about 300 to 430 m from the wave', () => {
    for (const x of abscissas) {
      expect(coastline(x)).toBeLessThan(-295);
      expect(coastline(x)).toBeGreaterThan(-430);
    }
  });

  it('repeats without a seam, however far the ride goes', () => {
    for (const x of [0, 1234, 5199]) {
      expect(coastline(x + 40 * COAST_PERIOD)).toBeCloseTo(coastline(x), 6);
      expect(coastline(x - COAST_PERIOD)).toBeCloseTo(coastline(x), 6);
    }
    expect(coastline(COAST_PERIOD - 0.01)).toBeCloseTo(coastline(0.01), 1);
  });

  it('turns gently', () => {
    for (const x of abscissas) {
      expect(Math.abs(coastline(x + 10) - coastline(x))).toBeLessThan(6);
    }
  });
});

describe('distances along the coast', () => {
  it('go through the end of the period when that is shorter', () => {
    expect(coastDelta(100, 5100)).toBe(200);
    expect(coastDelta(5100, 100)).toBe(-200);
    expect(coastDelta(3 * COAST_PERIOD + 7, 0)).toBe(7);
  });

  it('shape bumps that vanish at their reach, on both sides of the seam', () => {
    expect(coastBump(5150, 5150, 200)).toBe(1);
    expect(coastBump(50, 5150, 200)).toBeCloseTo(0.5, 6);
    expect(coastBump(150, 5150, 200)).toBe(0);
  });
});

describe('islets', () => {
  const motus = motuLayout();

  it('are spaced by 250 to 500 m all along the period', () => {
    [...motus.slice(1).map(({ x }) => x), motus[0].x + COAST_PERIOD].forEach((x, i) => {
      expect(x - motus[i].x).toBeGreaterThanOrEqual(250);
      expect(x - motus[i].x).toBeLessThanOrEqual(500);
    });
  });

  it('leave the wave alone', () => {
    for (const { z, depth } of motus) {
      expect(z).toBeLessThanOrEqual(-90);
      expect(z).toBeGreaterThanOrEqual(-200);
      // The outline of the sand wanders by a fifth.
      expect(z + 1.2 * depth).toBeLessThan(-80);
    }
  });

  it('carry their palms on dry sand', () => {
    for (const { length, depth, palms } of motus) {
      expect(palms.length).toBeGreaterThan(0);
      for (const { x, z } of palms) expect(Math.hypot(x / length, z / depth)).toBeLessThan(0.76);
    }
  });
});
