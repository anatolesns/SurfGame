import { createRandom } from '@src/core/random';
import { addPartial } from './partials';
import type { Steps } from './steps';
import { bands, renderTexture } from './texture';

// A reverb is a burst of noise that loses its high notes first.
// Each row is [frequency, level in dB, seconds to lose 60 dB].
function* noiseTail(
  rows: [number, number, number][],
  seconds: number,
  attack: number,
  rate: number,
  seed: number,
): Steps<Float32Array[]> {
  const texture = {
    rate,
    seconds,
    loop: false,
    bands: bands(rows.map(([frequency, level, t60]) => [frequency, level, 0, attack, t60 * 145])),
    bursts: [{ time: 0, gain: 1, pan: 0.5 }],
    floor: 0,
    flutter: 0,
    flutterSeconds: 1,
  };
  const channels = yield* renderTexture(texture, createRandom(seed));
  for (const channel of channels) {
    const fade = Math.round(0.2 * channel.length);
    for (let i = 0; i < fade; i++) channel[channel.length - 1 - i] *= i / fade;
  }
  return channels;
}

// A wooden hall by the sea, where the music lives.
export function hallImpulse(rate: number): Steps<Float32Array[]> {
  return noiseTail(
    [
      [140, -10, 1.4],
      [300, -3, 2],
      [650, 0, 2.2],
      [1400, -2, 1.9],
      [2900, -6, 1.5],
      [6000, -12, 0.9],
    ],
    1.9,
    9,
    rate,
    11,
  );
}

// Inside the barrel: short, dense, and ringing at the resonances of a pipe of water.
export function* tubeImpulse(rate: number): Steps<Float32Array[]> {
  const channels = yield* noiseTail(
    [
      [90, -9, 0.6],
      [190, -3, 0.75],
      [400, 0, 0.75],
      [820, -1, 0.6],
      [1700, -5, 0.42],
      [3600, -12, 0.26],
    ],
    0.75,
    2,
    rate,
    23,
  );
  const random = createRandom(29);
  for (const channel of channels) {
    for (const [frequency, gain] of [
      [118, 0.3],
      [171, 0.45],
      [246, 0.5],
      [352, 0.45],
      [497, 0.4],
      [708, 0.3],
    ]) {
      const detuned = frequency * (0.985 + 0.03 * random());
      const partial = { frequency: detuned, gain, decay: 0.75, phase: 6.28 * random() };
      addPartial(channel, partial, rate);
    }
  }
  return channels;
}
