import { createRandom, type Random } from '@src/core/random';
import { filter, lowpass } from '@src/audio/dsp/filters';
import { scatter, type Spray } from '@src/audio/dsp/grains';
import { rms, scale } from '@src/audio/dsp/level';
import type { Steps } from '@src/audio/dsp/steps';
import { bands, burstTrain, renderTexture } from '@src/audio/dsp/texture';

export const LOOP_IDS = ['roar', 'rumble', 'fizz', 'hull', 'tear', 'wind', 'bubbles'] as const;

export type LoopId = (typeof LOOP_IDS)[number];

interface Loop {
  rate: number;
  render(random: Random): Steps<Float32Array[]>;
}

// Rows of bands(): [frequency, level in dB, delay, attack, decay].
export const LOOPS: Record<LoopId, Loop> = {
  // The lip hammering the trough: each impact goes from thunder to hiss.
  roar: {
    rate: 24000,
    render: (random) =>
      renderTexture(
        {
          rate: 24000,
          seconds: 13,
          loop: true,
          floor: 0.5,
          flutter: 0.2,
          flutterSeconds: 0.05,
          bursts: burstTrain(13, 2.4, 0.35, 0.6, random),
          bands: bands([
            [70, -3, 0, 30, 260],
            [140, 0, 8, 30, 300],
            [280, 0, 18, 35, 360],
            [560, -3, 32, 40, 430],
            [1100, -7, 50, 50, 560],
            [2200, -12, 80, 65, 750],
            [4400, -17, 115, 85, 950],
            [8000, -23, 160, 100, 1150],
          ]),
        },
        random,
      ),
  },
  rumble: {
    rate: 8000,
    render: (random) =>
      renderTexture(
        {
          rate: 8000,
          seconds: 17,
          loop: true,
          floor: 0.45,
          flutter: 0.3,
          flutterSeconds: 0.14,
          bursts: burstTrain(17, 0.9, 0.5, 0.5, random),
          bands: bands([
            [38, 0, 0, 80, 700],
            [62, 0, 10, 70, 600],
            [105, -5, 20, 60, 500],
          ]),
        },
        random,
      ),
  },
  // Foam: thousands of tiny bubbles bursting.
  fizz: {
    rate: 48000,
    *render(random) {
      const channels = [new Float32Array(48000 * 7), new Float32Array(48000 * 7)];
      const spray = { density: 6000, spread: 0.5, shape: () => 1 };
      yield* scatter(
        channels,
        7,
        { ...spray, frequency: [2400, 11000], periods: [6, 20], glide: [0, 0.1] },
        random,
        48000,
      );
      return channels;
    },
  },
  // Water slapping and running along the board.
  hull: {
    rate: 24000,
    render: (random) =>
      renderTexture(
        {
          rate: 24000,
          seconds: 7,
          loop: true,
          floor: 0.4,
          flutter: 0.3,
          flutterSeconds: 0.015,
          bursts: burstTrain(7, 13, 0.55, 1, random),
          bands: bands([
            [250, -5, 0, 5, 70],
            [500, -2, 2, 5, 60],
            [1000, 0, 4, 5, 55],
            [2000, -3, 7, 6, 55],
            [4000, -8, 10, 7, 60],
            [8000, -15, 14, 8, 70],
          ]),
        },
        random,
      ),
  },
  // The rail ripping the face: noise torn dozens of times per second.
  tear: {
    rate: 48000,
    render: (random) =>
      renderTexture(
        {
          rate: 48000,
          seconds: 5,
          loop: true,
          floor: 0.3,
          flutter: 0.4,
          flutterSeconds: 0.006,
          bursts: burstTrain(5, 70, 0.7, 1, random),
          bands: bands([
            [900, -9, 0, 1, 14],
            [1800, -3, 0, 1, 12],
            [3500, 0, 1, 1, 10],
            [6500, -3, 1, 1, 9],
            [11000, -9, 2, 1, 9],
          ]),
        },
        random,
      ),
  },
  wind: {
    rate: 24000,
    render: (random) =>
      renderTexture(
        {
          rate: 24000,
          seconds: 11,
          loop: true,
          floor: 1,
          flutter: 0.35,
          flutterSeconds: 0.35,
          bursts: [],
          bands: bands([
            [120, -6, 0, 1, 1],
            [240, 0, 0, 1, 1],
            [480, 0, 0, 1, 1],
            [950, -4, 0, 1, 1],
            [1900, -10, 0, 1, 1],
            [3800, -18, 0, 1, 1],
          ]),
        },
        random,
      ),
  },
  // Air escaping under water, in clusters.
  bubbles: {
    rate: 24000,
    *render(random) {
      const seconds = 9;
      const channels = [new Float32Array(24000 * seconds), new Float32Array(24000 * seconds)];
      const clusters = burstTrain(seconds, 1.6, 0, 0, random).map(({ time }) => time);
      const spray: Spray = {
        density: 110,
        shape: (time) =>
          clusters.reduce((sum, at) => sum + Math.exp(-(((time - at) / 0.16) ** 2)), 0.05),
        frequency: [240, 1300],
        periods: [9, 22],
        // Any wider and the biggest ones would jump out.
        spread: 0.4,
        glide: [0.15, 0.7],
      };
      yield* scatter(channels, seconds, spray, random, 24000);
      // Rounds off the start of each bubble, which would tick.
      return channels.map((channel) => filter(channel, lowpass(900, 0.6, 24000), 2400));
    },
  },
};

// Every loop comes out at the same loudness, -20 dB RMS.
export function* renderLoop(id: LoopId): Steps<Float32Array[]> {
  const channels = yield* LOOPS[id].render(createRandom(LOOP_IDS.indexOf(id) + 1));
  const level = Math.hypot(...channels.map((channel) => rms(channel))) / Math.SQRT2;
  return channels.map((channel) => scale(channel, 0.1 / level));
}
