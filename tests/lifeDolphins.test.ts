import { describe, expect, it } from 'vitest';
import {
  endHeight,
  type LeapPose,
  planLeaps,
  POD_SIZE,
  poseLeap,
  poseSwim,
  SUBMERGED,
  SWIM_DURATION,
} from '@src/life/dolphins/choreography';

const LENGTH = 4.1;
const pose: LeapPose = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, arch: 0, tail: 0 };
const shows = [11, 12, 13, 14, 15, 16].map(planLeaps);

describe('dolphin show', () => {
  it('lasts about six seconds', () => {
    for (const leaps of shows) {
      const end = Math.max(...leaps.map((leap) => leap.start + leap.duration));
      expect(end).toBeGreaterThan(5.5);
      expect(end).toBeLessThan(8);
    }
  });

  it('stays ahead of the surfer and out of the way', () => {
    for (const leap of shows.flat()) {
      for (let k = 0; k <= 1; k += 0.05) {
        poseLeap(leap, k, pose);
        expect(pose.x).toBeGreaterThan(20);
        expect(pose.x).toBeLessThan(65);
        expect(pose.z).toBeGreaterThan(-20);
        expect(pose.z).toBeLessThan(-6.5);
      }
    }
  });

  it('flies in the frame of the chase camera', () => {
    for (const leap of shows.flat()) {
      for (let k = 0.2; k <= 0.85; k += 0.05) {
        poseLeap(leap, k, pose);
        // Usual place of the camera in the open, and left border of its view.
        expect(Math.atan2(pose.z + 4, pose.x + 1.4)).toBeGreaterThan(-0.38);
      }
    }
  });

  it('staggers the leaps and never needs more bodies than the pod has', () => {
    for (const leaps of shows) {
      for (let t = 0; t < 9; t += 0.05) {
        const seen = leaps.filter(({ start, duration }) => {
          const k = (t - start) / duration;
          return k >= -SUBMERGED && k <= 1 + SUBMERGED;
        });
        expect(seen.length).toBeLessThanOrEqual(POD_SIZE);
      }
      const starts = leaps.map((leap) => leap.start);
      for (let i = 1; i < starts.length; i++)
        expect(starts[i] - starts[i - 1]).toBeGreaterThan(0.1);
    }
  });

  it('leaves the water beak first, lands beak first, and is hidden before and after', () => {
    const [leap] = shows[0];
    const ends = (k: number) => {
      poseLeap(leap, k, pose);
      return { beak: endHeight(pose, LENGTH, 1), tail: endHeight(pose, LENGTH, -1) };
    };
    expect(ends(0.02).beak).toBeGreaterThan(0.5);
    expect(ends(0.02).tail).toBeLessThan(0);
    expect(ends(0.5).beak).toBeGreaterThan(1);
    expect(ends(0.5).tail).toBeGreaterThan(1);
    expect(ends(0.98).beak).toBeLessThan(0);
    expect(ends(0.98).tail).toBeGreaterThan(0.5);
    expect(ends(-SUBMERGED).beak).toBeLessThan(0);
    expect(ends(1 + SUBMERGED).tail).toBeLessThan(0);
  });
});

describe('distant swimmers', () => {
  it('only show a back and a fin, far from the wave', () => {
    for (let t = 0; t <= SWIM_DURATION; t += 0.05) {
      poseSwim(t, pose);
      expect(pose.x).toBeGreaterThan(55);
      expect(pose.z).toBeLessThan(-20);
      expect(pose.y).toBeLessThan(-0.1);
    }
    expect(poseSwim(0, pose).y).toBeLessThan(-1);
  });
});
