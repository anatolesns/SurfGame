import { type Random, randomBetween } from '@src/core/random';
import { gaussian } from './noise';
import type { Steps } from './steps';

interface Grain {
  frequency: number;
  // Seconds to lose 60 dB.
  decay: number;
  gain: number;
  // Relative rise of the frequency over the decay: a bubble goes up.
  glide: number;
  // [0, 1] from left to right.
  pan: number;
}

// One decaying sine, wrapped around the end of the channels.
function addGrain(channels: Float32Array[], at: number, grain: Grain, rate: number): void {
  const [left, right] = channels;
  const length = Math.min(left.length, Math.round(grain.decay * rate));
  const keep = 10 ** (-3 / (grain.decay * rate));
  const step = (2 * Math.PI * grain.frequency) / rate;
  const bend = (step * grain.glide) / length;
  const gainLeft = grain.gain * Math.sqrt(1 - grain.pan);
  const gainRight = grain.gain * Math.sqrt(grain.pan);
  // A rotating vector whose own speed rotates: a chirp without any call to sin().
  const cosBend = Math.cos(bend);
  const sinBend = Math.sin(bend);
  let stepX = keep * Math.cos(step);
  let stepY = keep * Math.sin(step);
  let x = 1;
  let y = 0;
  for (let i = 0, k = at % left.length; i < length; i++, k++) {
    if (k === left.length) k = 0;
    left[k] += gainLeft * y;
    right[k] += gainRight * y;
    const nextX = x * stepX - y * stepY;
    y = x * stepY + y * stepX;
    x = nextX;
    const nextStep = stepX * cosBend - stepY * sinBend;
    stepY = stepX * sinBend + stepY * cosBend;
    stepX = nextStep;
  }
}

export interface Spray {
  // Grains per second, thinned over time by `shape` in [0, 1].
  density: number;
  shape(time: number): number;
  frequency: [number, number];
  // Decay, in periods of the grain.
  periods: [number, number];
  // Log-normal spread of the strengths.
  spread: number;
  glide: [number, number];
}

// Scatters independent grains over `seconds`: foam, droplets, bubbles.
export function* scatter(
  channels: Float32Array[],
  seconds: number,
  spray: Spray,
  random: Random,
  rate: number,
): Steps<void> {
  const [low, high] = spray.frequency;
  const count = Math.round(seconds * spray.density);
  for (let i = 1; i <= count; i++) {
    if (i % 4000 === 0) yield;
    const time = random() * seconds;
    if (random() > spray.shape(time)) continue;
    const frequency = low * (high / low) ** random();
    const grain = {
      frequency,
      decay: randomBetween(random, spray.periods[0], spray.periods[1]) / frequency,
      // Either sign, or the sum would drift away from zero.
      gain: Math.sign(random() - 0.5) * Math.exp(spray.spread * Math.min(2, gaussian(random))),
      glide: randomBetween(random, spray.glide[0], spray.glide[1]),
      pan: random(),
    };
    addGrain(channels, Math.floor(time * rate), grain, rate);
  }
}
