import { describe, expect, it } from 'vitest';
import { COAST_PERIOD, coastline } from '@src/scenery/coast';
import { BACK_CRESTS, createMassifs, FRONT_CRESTS } from '@src/scenery/massifs';
import { createRelief, FRONT_RANGE, LIGHTHOUSE, plainWidth } from '@src/scenery/relief';
import { traceStream } from '@src/scenery/waterfall';

const relief = createRelief(FRONT_RANGE);

describe('massifs', () => {
  it('reach the altitude drawn along their crests', () => {
    for (const crests of [FRONT_CRESTS, BACK_CRESTS]) {
      const height = createMassifs(crests);
      for (const { points } of crests) {
        for (const [x, z, altitude] of points) {
          expect(height(x, z)).toBeGreaterThanOrEqual(altitude - 0.01);
          expect(height(x + COAST_PERIOD, z)).toBeCloseTo(height(x, z), 3);
        }
      }
    }
  });

  it('leave the wave alone', () => {
    const height = createMassifs(FRONT_CRESTS);
    for (let x = 0; x < COAST_PERIOD; x += 50) expect(height(x, -60)).toBe(0);
  });
});

describe('relief', () => {
  it('meets the sea at the coastline and goes on under water', () => {
    for (let x = 0; x < COAST_PERIOD; x += 130) {
      expect(relief.heightAt(x, coastline(x))).toBeCloseTo(0, 5);
      expect(relief.heightAt(x, coastline(x) + 20)).toBeLessThan(-1);
    }
  });

  it('stays flat behind the beaches', () => {
    for (let x = 0; x < COAST_PERIOD; x += 65) {
      if (plainWidth(x) < 90) continue;
      expect(relief.heightAt(x, coastline(x) - 40)).toBeLessThan(8);
    }
  });

  it('rises to summits worth the trip', () => {
    const highest = relief.height.reduce((best, height) => Math.max(best, height), 0);
    expect(highest).toBeGreaterThan(550);
    expect(highest).toBeLessThan(800);
  });

  it('has no step at the end of the period', () => {
    for (let z = -400; z > -1400; z -= 50) {
      const before = relief.heightAt(COAST_PERIOD - 0.01, z);
      expect(relief.heightAt(0.01, z)).toBeCloseTo(before, 0);
    }
  });

  it('offers a level terrace to the lighthouse', () => {
    for (const [dx, dz] of [
      [0, 0],
      [8, 0],
      [-8, 0],
      [0, 8],
      [0, -8],
    ]) {
      const ground = relief.heightAt(LIGHTHOUSE.x + dx, LIGHTHOUSE.z + dz);
      expect(Math.abs(ground - LIGHTHOUSE.altitude)).toBeLessThan(1.5);
    }
  });
});

describe('waterfalls', () => {
  it('run straight down a cone, between both altitudes', () => {
    const cone = { heightAt: (x: number, z: number) => 300 - 2 * Math.hypot(x, z) };
    const path = traceStream(cone, { spring: [30, 40], top: 180, foot: 20 });
    expect(path[0].y).toBeLessThanOrEqual(180);
    expect(path[path.length - 1].y).toBeGreaterThanOrEqual(20);
    expect(path.length).toBeGreaterThan(10);
    for (const { x, z } of path) expect(z / x).toBeCloseTo(4 / 3, 2);
  });

  it('stop in a hollow', () => {
    const bowl = { heightAt: (x: number, z: number) => 0.05 * (x * x + z * z) };
    const path = traceStream(bowl, { spring: [30, 0], top: 100, foot: -1 });
    const { x, z } = path[path.length - 1];
    expect(Math.hypot(x, z)).toBeLessThan(6);
  });

  it('find their way down the cliffs of the island', () => {
    const path = traceStream(relief, { spring: [3152, -532], top: 300, foot: 92 });
    expect(path[0].y - path[path.length - 1].y).toBeGreaterThan(150);
    // Down to the sea side.
    expect(path[path.length - 1].z).toBeGreaterThan(path[0].z);
  });
});
