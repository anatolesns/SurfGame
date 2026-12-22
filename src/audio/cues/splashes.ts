import { type Random, randomBetween } from '@src/core/random';
import { scatter, type Spray } from '@src/audio/dsp/grains';
import { add } from '@src/audio/dsp/level';
import type { Steps } from '@src/audio/dsp/steps';
import { bands, type Burst, renderTexture } from '@src/audio/dsp/texture';
import { type Effect, EFFECT_RATE } from './effect';

interface Splash {
  seconds: number;
  bursts(random: Random): Burst[];
  // Rows of bands(): [frequency, level in dB, delay, attack, decay], times in ms.
  rows: Parameters<typeof bands>[0];
  // Droplets falling back: how many per second at first, when they start, how long they last.
  drops?: {
    density: number;
    start: number;
    fall: number;
    level: number;
    pitch: Spray['frequency'];
  };
}

const single = (): Burst[] => [{ time: 0, gain: 1, pan: 0.5 }];

function* render(splash: Splash, random: Random): Steps<Float32Array[]> {
  const { seconds, rows, drops } = splash;
  const texture = {
    rate: EFFECT_RATE,
    seconds,
    loop: false,
    floor: 0,
    flutter: 0.3,
    flutterSeconds: 0.03,
    bursts: splash.bursts(random),
    bands: bands(rows),
  };
  const channels = yield* renderTexture(texture, random);
  if (!drops) return channels;
  const { density, start, fall, level, pitch } = drops;
  const rain = channels.map(({ length }) => new Float32Array(length));
  const spray: Spray = {
    density,
    shape: (time) => (time < start ? 0 : Math.exp((start - time) / fall)),
    frequency: pitch,
    periods: [8, 24],
    spread: 0.6,
    glide: [0, 0.2],
  };
  yield* scatter(rain, seconds, spray, random, EFFECT_RATE);
  channels.forEach((channel, i) => add(channel, rain[i], level));
  return channels;
}

const water = (takes: number, splash: Splash): Effect => ({
  takes,
  render: (random) => render(splash, random),
});

// A section of the wave throwing over: thunder first, then the wash of foam.
export const crash = water(4, {
  seconds: 2.6,
  bursts: (random) => [
    { time: 0, gain: 1, pan: 0.5 },
    ...Array.from({ length: 4 }, () => ({
      time: randomBetween(random, 0.06, 0.7),
      gain: randomBetween(random, 0.2, 0.65),
      pan: randomBetween(random, 0.25, 0.75),
    })),
  ],
  rows: [
    [55, 2, 0, 14, 170],
    [110, 2, 5, 14, 210],
    [230, 0, 14, 18, 270],
    [480, -3, 28, 24, 340],
    [1000, -8, 48, 32, 430],
    [2100, -13, 80, 50, 560],
    [4300, -18, 120, 75, 700],
    [8500, -24, 170, 95, 820],
  ],
  drops: { density: 1500, start: 0.15, fall: 0.6, level: 0.05, pitch: [2200, 9000] },
});

// The rail throwing a fan of water: a tearing attack, then droplets raining down.
export const spray = water(3, {
  seconds: 1.3,
  bursts: (random) => [
    { time: 0, gain: 1, pan: 0.5 },
    { time: randomBetween(random, 0.04, 0.07), gain: 0.7, pan: 0.3 },
    { time: randomBetween(random, 0.09, 0.14), gain: 0.5, pan: 0.7 },
  ],
  rows: [
    [160, -7, 0, 4, 60],
    [420, -6, 0, 4, 70],
    [900, -5, 0, 3, 80],
    [1900, -2, 2, 3, 100],
    [3800, 0, 4, 4, 130],
    [7200, -3, 8, 5, 170],
    [12000, -9, 12, 7, 200],
  ],
  drops: { density: 2600, start: 0.05, fall: 0.26, level: 0.16, pitch: [2000, 8500] },
});

// The board slapping the water flat.
export const splash = water(3, {
  seconds: 1.4,
  bursts: (random) => [
    { time: 0, gain: 1, pan: 0.5 },
    { time: randomBetween(random, 0.05, 0.09), gain: 0.55, pan: 0.65 },
  ],
  rows: [
    [80, 0, 0, 4, 90],
    [160, 1, 0, 4, 100],
    [340, 2, 0, 3, 120],
    [720, 1, 2, 4, 160],
    [1500, -2, 5, 6, 220],
    [3200, -6, 12, 11, 290],
    [6800, -11, 24, 18, 340],
  ],
  drops: { density: 1300, start: 0.08, fall: 0.3, level: 0.1, pitch: [1500, 6500] },
});

// Leaving the lip: a breath that rises from low to high.
export const whoosh = water(2, {
  seconds: 0.9,
  bursts: single,
  rows: [
    [260, -3, 0, 40, 60],
    [520, -1, 45, 45, 65],
    [1050, 0, 90, 50, 75],
    [2100, -2, 135, 55, 95],
    [4200, -6, 180, 55, 130],
    [8400, -12, 220, 60, 150],
  ],
});

// The wave picking up the board.
export const surge = water(2, {
  seconds: 2.4,
  bursts: single,
  rows: [
    [65, 0, 0, 220, 420],
    [130, 1, 50, 210, 420],
    [280, 1, 110, 200, 400],
    [600, 0, 190, 190, 390],
    [1300, -3, 280, 180, 400],
    [2800, -8, 370, 170, 450],
    [6000, -14, 450, 170, 520],
  ],
});

// The lip closing overhead: the light goes out from the top of the spectrum.
export const inhale = water(2, {
  seconds: 2.2,
  bursts: single,
  rows: [
    [6500, -14, 0, 25, 90],
    [3200, -9, 0, 40, 150],
    [1600, -5, 10, 70, 220],
    [800, -1, 20, 110, 320],
    [400, 1, 30, 150, 430],
    [200, 3, 40, 180, 520],
    [95, 4, 50, 200, 600],
    [55, 4, 60, 210, 640],
  ],
});

// The barrel spitting its surfer out in a cloud of spray.
export const spit = water(2, {
  seconds: 2.4,
  bursts: (random) => [
    { time: 0, gain: 1, pan: 0.5 },
    { time: 0.05, gain: 0.6, pan: randomBetween(random, 0.15, 0.35) },
    { time: 0.1, gain: 0.5, pan: randomBetween(random, 0.65, 0.85) },
  ],
  rows: [
    [90, 0, 0, 8, 130],
    [260, -3, 0, 8, 130],
    [600, -5, 0, 7, 170],
    [1300, -3, 0, 7, 260],
    [2700, 0, 4, 9, 380],
    [5500, -1, 10, 14, 540],
    [10500, -6, 18, 20, 680],
  ],
  drops: { density: 3200, start: 0.12, fall: 0.6, level: 0.14, pitch: [2600, 10500] },
});

// Rolled by the wave: heavy masses of water passing from one ear to the other, slower and slower.
export const tumble = water(1, {
  seconds: 4.2,
  bursts: () => [
    { time: 0, gain: 1.6, pan: 0.5 },
    { time: 0.16, gain: 1, pan: 0.2 },
    { time: 0.42, gain: 1.1, pan: 0.85 },
    { time: 0.76, gain: 1, pan: 0.12 },
    { time: 1.17, gain: 0.85, pan: 0.88 },
    { time: 1.68, gain: 0.65, pan: 0.15 },
    { time: 2.3, gain: 0.45, pan: 0.8 },
    { time: 3.05, gain: 0.25, pan: 0.3 },
  ],
  rows: [
    [48, 5, 0, 30, 200],
    [100, 4, 5, 35, 210],
    [210, 2, 10, 40, 200],
    [430, -1, 15, 40, 180],
    [900, -7, 20, 40, 150],
    [1900, -14, 20, 35, 110],
    [4200, -20, 10, 20, 80],
  ],
  drops: { density: 160, start: 0.5, fall: 1.4, level: 0.28, pitch: [240, 1100] },
});
