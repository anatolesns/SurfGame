import { describe, expect, it } from 'vitest';
import { createRandom } from '@src/core/random';
import { EFFECT_IDS, renderEffect } from '@src/audio/cues/effects';
import { peak, rms } from '@src/audio/dsp/level';
import { complete } from '@src/audio/dsp/steps';
import { INSTRUMENTS, renderInstrument } from '@src/audio/instruments/band';
import { hertz } from '@src/audio/instruments/instrument';
import { LOOP_IDS, renderLoop } from '@src/audio/water/loops';

// Pitch by autocorrelation around the expected one, in cents.
function detune(data: Float32Array, rate: number, expected: number): number {
  const start = Math.round(0.15 * rate);
  const size = Math.round(0.35 * rate);
  const periods = Math.max(1, Math.floor((0.12 * rate) / (rate / expected)));
  const correlation = (lag: number) => {
    let sum = 0;
    for (let i = start; i < start + size; i++) sum += data[i] * data[i + lag];
    return sum;
  };
  const center = (periods * rate) / expected;
  // Less than half a period on each side, or it could lock onto the next one.
  const reach = Math.min(0.01 * center, (0.45 * rate) / expected);
  let best = Math.round(center);
  for (let lag = Math.floor(center - reach); lag <= center + reach; lag++) {
    if (correlation(lag) > correlation(best)) best = lag;
  }
  const [before, at, after] = [best - 1, best, best + 1].map(correlation);
  const lag = best + (0.5 * (before - after)) / (before - 2 * at + after);
  return 1200 * Math.log2((periods * rate) / lag / expected);
}

describe('instruments', () => {
  it('are in tune', () => {
    for (const id of [
      'nylon',
      'ukulele',
      'electric',
      'bass',
      'electricPiano',
      'kalimba',
    ] as const) {
      const { notes, dynamics, rate } = INSTRUMENTS[id];
      complete(renderInstrument(id)).forEach((take, i) => {
        const midi = notes[Math.floor(i / dynamics.length)];
        const cents = detune(take, rate, hertz(midi));
        expect(Math.abs(cents), `${id} ${midi}: ${cents.toFixed(1)} cents`).toBeLessThan(4);
      });
    }
  });

  it('start and end in silence, without any broken sample', () => {
    for (const [id, instrument] of Object.entries(INSTRUMENTS)) {
      const { attack, notes, dynamics, render } = instrument;
      const take = render(notes[1], dynamics[0], createRandom(1));
      expect(take.every(Number.isFinite), id).toBe(true);
      expect(peak(take), id).toBeGreaterThan(0.05);
      expect(peak(take), id).toBeLessThan(1.6);
      if (attack !== undefined) continue;
      expect(Math.abs(take[0]), id).toBeLessThan(0.001);
      expect(Math.abs(take[take.length - 1]), id).toBeLessThan(0.001);
    }
  });
});

describe('water', () => {
  it('loops without a seam, centered and at the same loudness', () => {
    for (const id of LOOP_IDS) {
      const channels = complete(renderLoop(id));
      expect(Math.hypot(...channels.map((channel) => rms(channel))) / Math.SQRT2).toBeCloseTo(0.1);
      for (const channel of channels) {
        const mean = channel.reduce((sum, value) => sum + value, 0) / channel.length;
        expect(Math.abs(mean), id).toBeLessThan(0.002);
        const seam = Math.abs(channel[0] - channel[channel.length - 1]);
        const steps = channel.slice(1, 4000).map((value, i) => Math.abs(value - channel[i]));
        expect(seam, id).toBeLessThanOrEqual(1.5 * peak(steps));
      }
    }
  });
});

describe('effects', () => {
  it('share one peak level, and fade to nothing', () => {
    for (const id of EFFECT_IDS) {
      for (const channels of complete(renderEffect(id))) {
        expect(Math.max(...channels.map(peak)), id).toBeCloseTo(0.7);
        for (const channel of channels) {
          expect(channel.every(Number.isFinite), id).toBe(true);
          expect(Math.abs(channel[channel.length - 1]), id).toBeLessThan(0.001);
        }
      }
    }
  });
});
