import { type Random } from '@src/core/random';
import { bandpass, filter } from './filters';
import { drift, gaussian, whiteNoise } from './noise';
import type { Steps } from './steps';

// Water is noise whose octaves are shaken by the same bursts, the high ones later and longer.
export interface Band {
  frequency: number;
  level: number;
  // Answer to a burst, in seconds.
  delay: number;
  attack: number;
  decay: number;
}

export interface Burst {
  time: number;
  gain: number;
  // [0, 1] from left to right.
  pan: number;
}

export interface Texture {
  rate: number;
  seconds: number;
  loop: boolean;
  bands: Band[];
  bursts: Burst[];
  // Steady level under the bursts.
  floor: number;
  // Log-normal shimmer of each band and the time it takes to change.
  flutter: number;
  flutterSeconds: number;
}

// Envelopes are computed once every STEP samples.
const STEP = 32;
const BAND_Q = 0.9;

// Each row is [frequency, level in dB, delay, attack, decay] with times in milliseconds.
export function bands(rows: [number, number, number, number, number][]): Band[] {
  return rows.map(([frequency, level, delay, attack, decay]) => ({
    frequency,
    level: 10 ** (level / 20),
    delay: delay / 1000,
    attack: attack / 1000,
    decay: decay / 1000,
  }));
}

// Random instants, more regular than a pure Poisson process so that no hole or pile stands out.
export function burstTrain(
  seconds: number,
  perSecond: number,
  spread: number,
  width: number,
  random: Random,
): Burst[] {
  const count = Math.round(seconds * perSecond);
  return Array.from({ length: count }, (_, i) => ({
    time: ((i + 1.4 * random()) / perSecond) % seconds,
    gain: Math.exp(spread * gaussian(random)),
    pan: 0.5 + width * (random() - 0.5),
  }));
}

function envelope(texture: Texture, band: Band, side: number, random: Random): Float32Array {
  const { rate, loop } = texture;
  const count = Math.round((texture.seconds * rate) / STEP);
  const impulses = new Float32Array(count);
  for (const burst of texture.bursts) {
    const at = Math.round(((burst.time + band.delay) * rate) / STEP);
    const angle = (burst.pan * Math.PI) / 2;
    const gain = burst.gain * Math.SQRT2 * (side === 0 ? Math.cos(angle) : Math.sin(angle));
    if (loop) impulses[at % count] += gain;
    else if (at < count) impulses[at] += gain;
  }
  const keep = Math.exp(-STEP / (band.decay * rate));
  const rise = 1 - Math.exp(-STEP / (band.attack * rate));
  const shimmer = drift(count, (texture.flutterSeconds * rate) / STEP, random);
  const points = new Float32Array(count + 1);
  let level = 0;
  let smooth = 0;
  // A loop needs a first turn to know how it ends.
  for (let i = loop ? -count : 0; i < count; i++) {
    level = level * keep + impulses[(i + count) % count];
    smooth += rise * (level - smooth);
    const burst = smooth / (1 + 0.35 * smooth);
    if (i >= 0) points[i] = (texture.floor + burst) * Math.exp(texture.flutter * shimmer[i]);
  }
  points[count] = loop ? points[0] : points[count - 1];
  return points;
}

function addBand(out: Float32Array, texture: Texture, band: Band, side: number, random: Random) {
  const { rate } = texture;
  const points = envelope(texture, band, side, random);
  const noise = filter(
    whiteNoise(out.length, random),
    bandpass(band.frequency, BAND_Q, rate),
    texture.loop ? rate * 0.25 : 0,
  );
  // Brings the band of a uniform white noise back to unit power.
  const gain = band.level * Math.sqrt((3 * BAND_Q * rate) / (Math.PI * band.frequency));
  for (let p = 0, i = 0; p < points.length - 1; p++) {
    const slope = (points[p + 1] - points[p]) / STEP;
    for (let k = 0; k < STEP; k++, i++) out[i] += gain * noise[i] * (points[p] + slope * k);
  }
}

export function* renderTexture(texture: Texture, random: Random): Steps<Float32Array[]> {
  const length = Math.round((texture.seconds * texture.rate) / STEP) * STEP;
  const channels = [new Float32Array(length), new Float32Array(length)];
  for (const band of texture.bands) {
    for (const [side, channel] of channels.entries()) {
      addBand(channel, texture, band, side, random);
      yield;
    }
  }
  return channels;
}
