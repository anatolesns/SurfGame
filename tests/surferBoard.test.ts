import { describe, expect, it } from 'vitest';
import { createBoardGeometry } from '@src/surfer/board/boardMesh';
import {
  deckHeight,
  HALF_LENGTH,
  halfWidth,
  railPoint,
  rocker,
  thickness,
} from '@src/surfer/board/boardShape';

const stations = Array.from({ length: 95 }, (_, i) => -HALF_LENGTH + (i * 2 * HALF_LENGTH) / 94);

describe('surfboard', () => {
  it('has the size of a shortboard', () => {
    const geometry = createBoardGeometry();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    expect(box?.min.x).toBeCloseTo(-0.94, 2);
    expect(box?.max.x).toBeCloseTo(0.94, 2);
    expect(box?.min.z).toBeCloseTo(-0.25, 2);
    expect(box?.max.z).toBeCloseTo(0.25, 2);
    expect(thickness(0)).toBeCloseTo(0.06, 2);
  });

  it('narrows, thins out and rises toward the nose and the tail', () => {
    for (const end of [-HALF_LENGTH, HALF_LENGTH]) {
      expect(halfWidth(end)).toBeLessThan(0.4 * halfWidth(0));
      expect(thickness(end)).toBeLessThan(0.5 * thickness(0));
      expect(rocker(end)).toBeGreaterThan(rocker(0) + 0.03);
    }
  });

  it('has a smooth outline and rocker', () => {
    stations.slice(1).forEach((x, i) => {
      expect(Math.abs(halfWidth(x) - halfWidth(stations[i]))).toBeLessThan(0.03);
      expect(Math.abs(rocker(x) - rocker(stations[i]))).toBeLessThan(0.01);
    });
  });

  it('gives the hands a rail on the outline, between the bottom and the deck', () => {
    for (const x of stations.slice(4, -4)) {
      const right = railPoint(x, 1);
      expect(right.z).toBeCloseTo(halfWidth(x), 6);
      expect(railPoint(x, -1).z).toBeCloseTo(-right.z, 6);
      expect(right.y).toBeGreaterThan(rocker(x));
      expect(right.y).toBeLessThan(deckHeight(x, 0));
    }
  });
});
