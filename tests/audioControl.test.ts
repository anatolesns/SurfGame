import { describe, expect, it } from 'vitest';
import { CALM, createSmoother } from '@src/audio/control';
import { mixLevels } from '@src/audio/mix';
import type { AudioFrame } from '@src/audio/types';
import { boardLevels, oceanLevels, swell } from '@src/audio/water/levels';

const FRAME = 1 / 60;
const FULL: AudioFrame = { ...CALM, speed: 1, curl: 1, flow: 1 };

function levels(frame: Partial<AudioFrame>, breath = 0) {
  const state = { ...FULL, ...frame };
  return { ...oceanLevels(state, breath), ...boardLevels(state), mix: mixLevels(state, 0) };
}

describe('smoother', () => {
  it('follows the rail within one frame', () => {
    const smoother = createSmoother();
    smoother.update({ ...CALM, carve: 1 }, FRAME);
    expect(smoother.state.carve).toBeGreaterThan(0.99);
    smoother.update(CALM, FRAME);
    smoother.update(CALM, FRAME);
    expect(smoother.state.carve).toBeLessThan(0.3);
  });

  it('takes the others smoothly, at the same pace whatever the frame rate', () => {
    const [slow, fast] = [createSmoother(), createSmoother()];
    for (let i = 0; i < 15; i++) slow.update(FULL, 1 / 30);
    for (let i = 0; i < 60; i++) fast.update(FULL, 1 / 120);
    expect(slow.state.curl).toBeCloseTo(fast.state.curl);
    expect(slow.state.curl).toBeLessThan(1);
  });

  it('survives values out of range', () => {
    const smoother = createSmoother();
    smoother.update({ ...CALM, speed: NaN, curl: Infinity, tube: 9, pan: -7 }, 1);
    for (const value of Object.values(smoother.state)) {
      expect(value).toBeGreaterThanOrEqual(-1);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it('opens the barrel at once on the way out, then lets a new one close', () => {
    const smoother = createSmoother();
    const inside = { ...FULL, tube: 1 };
    for (let i = 0; i < 60; i++) smoother.update(inside, FRAME);
    expect(smoother.state.tube).toBeGreaterThan(0.95);
    smoother.leaveTube();
    // The game may take a few frames to agree.
    for (let i = 0; i < 20; i++) smoother.update(inside, FRAME);
    expect(smoother.state.tube).toBe(0);
    smoother.update(FULL, FRAME);
    for (let i = 0; i < 60; i++) smoother.update(inside, FRAME);
    expect(smoother.state.tube).toBeGreaterThan(0.95);
  });
});

describe('levels', () => {
  it('bring the wave closer: louder and brighter', () => {
    const steps = [0, 0.25, 0.5, 0.75, 1].map((curl) => levels({ curl }));
    for (const [i, { roar, tone }] of steps.slice(1).entries()) {
      expect(roar).toBeGreaterThan(steps[i].roar);
      expect(tone).toBeGreaterThan(steps[i].tone);
    }
  });

  it('leave wind and little else in the air', () => {
    const ground = levels({ carve: 1 });
    const air = levels({ carve: 1, airborne: 1 });
    expect(air.hull).toBe(0);
    expect(air.tear).toBe(0);
    expect(air.roar).toBeLessThan(0.2 * ground.roar);
    expect(air.wind).toBeGreaterThan(1.5 * ground.wind);
    expect(air.mix.musicFloor).toBeGreaterThan(200);
  });

  it('turn the world inward in the barrel', () => {
    const outside = levels({});
    const inside = levels({ tube: 1 });
    expect(inside.mix.worldTone).toBeLessThan(2000);
    expect(inside.mix.musicTone).toBeLessThan(1500);
    expect(inside.mix.tubeSend).toBeGreaterThan(0.5);
    expect(outside.mix.tubeSend).toBe(0);
    expect(inside.wrap).toBeGreaterThan(0);
  });

  it('muffle everything under water', () => {
    const { mix } = levels({ underwater: 1 });
    expect(mix.worldTone).toBeLessThan(500);
    expect(mix.musicTone).toBeLessThan(500);
    expect(mix.bubbles).toBeGreaterThan(0);
  });

  it('put the wave on its side', () => {
    expect(levels({ pan: 0.5 }).pan).toBeGreaterThan(0.5);
    expect(levels({ pan: -0.5 }).pan).toBeLessThan(-0.5);
    expect(levels({ pan: 1 }).pan).toBeLessThanOrEqual(1);
  });

  it('breathe within a few decibels', () => {
    for (let time = 0; time < 600; time += 0.37) expect(Math.abs(swell(time))).toBeLessThan(5);
  });
});
