import { describe, expect, it } from 'vitest';
import { monotoneCurve } from '@src/core/curve';
import { damp, modulo, wrapAngle } from '@src/core/math';
import { createRandom, randomBetween } from '@src/core/random';

describe('monotone curve', () => {
  const xs = [-4, -1, 0, 5, 6];
  const ys = [12, 9, 9, 2, 0];
  const curve = monotoneCurve(xs, ys);

  it('goes through its points', () => {
    for (const [i, x] of xs.entries()) expect(curve(x)).toBeCloseTo(ys[i], 6);
  });

  it('never turns back between two points', () => {
    for (let x = -4; x < 6; x += 0.05) {
      expect(curve(x + 0.05)).toBeLessThanOrEqual(curve(x) + 1e-9);
    }
  });

  it('stays flat outside', () => {
    expect(curve(-50)).toBe(12);
    expect(curve(50)).toBe(0);
  });
});

describe('math', () => {
  it('damps the same way whatever the frame rate', () => {
    let slow = 10;
    let fast = 10;
    for (let i = 0; i < 30; i++) slow = damp(slow, 2, 4, 1 / 30);
    for (let i = 0; i < 144; i++) fast = damp(fast, 2, 4, 1 / 144);
    expect(slow).toBeCloseTo(fast, 9);
  });

  it('wraps angles around half a turn', () => {
    expect(wrapAngle(3 * Math.PI + 0.2)).toBeCloseTo(-Math.PI + 0.2, 9);
    expect(wrapAngle(-0.4)).toBeCloseTo(-0.4, 9);
  });

  it('keeps the modulo positive', () => {
    expect(modulo(-1, 5200)).toBe(5199);
    expect(modulo(5201, 5200)).toBe(1);
  });
});

describe('random', () => {
  it('replays the same draws for a seed', () => {
    const draw = (seed: number) => Array.from({ length: 5 }, createRandom(seed));
    expect(draw(7)).toEqual(draw(7));
    expect(draw(7)).not.toEqual(draw(8));
  });

  it('stays between its bounds and fills them', () => {
    const random = createRandom(3);
    const draws = Array.from({ length: 4000 }, () => randomBetween(random, 2, 6));
    expect(Math.min(...draws)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...draws)).toBeLessThan(6);
    expect(draws.reduce((a, b) => a + b, 0) / draws.length).toBeCloseTo(4, 1);
  });
});
