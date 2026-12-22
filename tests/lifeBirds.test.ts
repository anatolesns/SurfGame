import { describe, expect, it } from 'vitest';
import { beatWings, type BirdPose, glide, GLIDERS } from '@src/life/birds/flight';
import { createFlock } from '@src/life/birds/flock';

const pose = (): BirdPose => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  bank: 0,
  arm: 0,
  hand: 0,
  sweep: 0,
});
const turnBetween = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

describe('gliders', () => {
  it('stay in the sky ahead of the wave', () => {
    const out = pose();
    for (const glider of GLIDERS) {
      for (let t = 0; t < 300; t += 0.5) {
        glide(glider, t, out);
        expect(out.x).toBeGreaterThan(14);
        expect(out.x).toBeLessThan(90);
        expect(out.y).toBeGreaterThan(5);
        expect(out.y).toBeLessThan(26);
        expect(Math.abs(out.z)).toBeLessThan(46);
      }
    }
  });

  it('face the way they move and lean into the turn', () => {
    const now = pose();
    const next = pose();
    for (const glider of GLIDERS) {
      for (let t = 0; t < 60; t += 1.3) {
        glide(glider, t, now);
        glide(glider, t + 0.01, next);
        const heading = -Math.atan2(next.z - now.z, next.x - now.x);
        expect(Math.abs(turnBetween(now.yaw, heading))).toBeLessThan(0.05);
        // A growing yaw is a left turn, and a positive bank leans to the right.
        expect(Math.sign(now.bank)).toBe(-Math.sign(turnBetween(now.yaw, next.yaw)));
      }
    }
  });

  it('hold their wings still between two bursts', () => {
    const a = pose();
    const b = pose();
    beatWings('frigatebird', 0.3, 0, a);
    beatWings('frigatebird', 2.1, 0, b);
    expect(a).toEqual(b);
  });
});

describe('tern flock', () => {
  const DT = 1 / 60;
  const fly = (seed: number, check: (flock: ReturnType<typeof createFlock>, t: number) => void) => {
    const flock = createFlock(seed);
    flock.takeOff();
    for (let t = 0; t < 12; t += DT) {
      flock.step(DT, 10);
      check(flock, t);
    }
    return flock;
  };
  // Seen from the usual place of the chase camera.
  const bearing = (flock: ReturnType<typeof createFlock>) => {
    let sum = 0;
    for (let i = 0; i < flock.size; i++) {
      sum += Math.atan2(flock.positions[i * 3 + 2] + 4, flock.positions[i * 3] + 1.4);
    }
    return sum / flock.size;
  };

  it('ends by itself, and can start again', () => {
    const flock = fly(5, () => undefined);
    expect(flock.active).toBe(false);
    flock.takeOff();
    expect(flock.active).toBe(true);
  });

  it('keeps every bird apart and above the water', () => {
    for (const seed of [1, 5, 9]) {
      fly(seed, ({ positions, airtime, size }, t) => {
        if (t < 2.5 || t > 11 || Math.round(t / DT) % 10 !== 0) return;
        for (let i = 0; i < size; i++) {
          expect(airtime[i]).toBeGreaterThan(0);
          expect(positions[i * 3 + 1]).toBeGreaterThan(0);
          for (let j = 0; j < i; j++) {
            const gap = Math.hypot(
              positions[i * 3] - positions[j * 3],
              positions[i * 3 + 1] - positions[j * 3 + 1],
              positions[i * 3 + 2] - positions[j * 3 + 2],
            );
            expect(gap).toBeGreaterThan(0.45);
          }
        }
      });
    }
  });

  it('crosses the frame of the chase camera from left to right', () => {
    const bearings: number[] = [];
    fly(5, (flock) => bearings.push(bearing(flock)));
    // Left border of the view in the open.
    expect(Math.min(...bearings)).toBeGreaterThan(-0.4);
    expect(bearings[Math.round(1.5 / DT)]).toBeLessThan(-0.25);
    expect(bearings[Math.round(7.5 / DT)]).toBeGreaterThan(0.3);
  });
});
