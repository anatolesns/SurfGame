import { lerp, saturate } from '@src/core/math';
import type { Random } from '@src/core/random';
import { resonate } from '@src/audio/dsp/body';
import { filter, highpass, lowpass, peaking } from '@src/audio/dsp/filters';
import { add, saturate as overdrive } from '@src/audio/dsp/level';
import { pluckString, type StringTone } from '@src/audio/dsp/pluck';
import { along, finish, hertz, type Instrument, noteRange } from './instrument';

// Nothing in these sounds goes above 7 kHz: a low rate halves the time and memory they take.
const RATE = 24000;

// A real string swings in two planes, slightly out of tune, one dying faster than the other.
function twinString(
  midi: number,
  seconds: number,
  tone: StringTone,
  detune: number,
  rate: number,
  random: Random,
): Float32Array {
  const frequency = hertz(midi);
  const cents = 2 ** (detune / 1200);
  const first = pluckString(frequency * cents, seconds, tone, rate, random);
  const second = { ...tone, sustain: tone.sustain * 0.45, position: tone.position * 1.5 };
  add(first, pluckString(frequency / cents, seconds, second, rate, random), 0.55);
  return first;
}

// The finger leaving the string: a few milliseconds of noise that also knocks on the body.
function addTouch(data: Float32Array, seconds: number, gain: number, rate: number, random: Random) {
  const length = Math.round(seconds * rate);
  for (let i = 0; i < length; i++) {
    data[i] += gain * (random() * 2 - 1) * (1 - i / length) ** 2;
  }
}

export const nylon: Instrument = {
  notes: noteRange(40, 79, 3),
  dynamics: [0.35, 0.85],
  rate: RATE,
  release: 0.14,
  render(midi, dynamic, random) {
    const height = saturate(along(midi, 40, 79));
    const seconds = lerp(4.2, 1.9, height);
    const tone = {
      sustain: lerp(5.4, 2.2, height),
      treble: lerp(0.95, 0.42, height),
      position: 0.22 - 0.09 * dynamic,
      brightness: 1500 + 3600 * dynamic ** 1.5,
    };
    const string = twinString(midi, seconds, tone, 0.7, RATE, random);
    addTouch(string, 0.004, 0.1 + 0.25 * dynamic, RATE, random);
    const sound = resonate(
      string,
      [
        [102, 9, 0.9],
        [204, 13, 0.9],
        [262, 14, 0.4],
        [396, 18, 0.6],
        [545, 16, 0.35],
        [770, 12, 0.35],
        [1180, 8, 0.3],
      ],
      0.6,
      RATE,
    );
    filter(sound, peaking(2700, 0.7, 3, RATE));
    filter(sound, lowpass(6800, 0.6, RATE));
    filter(sound, highpass(62, 0.7, RATE));
    return finish(sound, RATE, 0.14, 0.7);
  },
};

export const ukulele: Instrument = {
  notes: noteRange(60, 84, 3),
  dynamics: [0.35, 0.85],
  rate: RATE,
  release: 0.1,
  render(midi, dynamic, random) {
    const height = saturate(along(midi, 60, 84));
    const tone = {
      sustain: lerp(1.7, 1.0, height),
      treble: lerp(0.5, 0.3, height),
      position: 0.3 - 0.08 * dynamic,
      brightness: 2800 + 4200 * dynamic,
    };
    const string = twinString(midi, 1.3, tone, 1.1, RATE, random);
    addTouch(string, 0.003, 0.15 + 0.3 * dynamic, RATE, random);
    const sound = resonate(
      string,
      [
        [262, 8, 0.9],
        [430, 14, 0.8],
        [620, 12, 0.5],
        [980, 9, 0.5],
        [1500, 7, 0.35],
      ],
      0.55,
      RATE,
    );
    filter(sound, peaking(3200, 0.7, 3, RATE));
    filter(sound, lowpass(8500, 0.6, RATE));
    filter(sound, highpass(170, 0.7, RATE));
    return finish(sound, RATE, 0.14, 0.4);
  },
};

// Clean electric guitar: neck pickup, a warm amplifier on the edge of breaking up.
export const electric: Instrument = {
  notes: noteRange(47, 86, 3),
  dynamics: [0.4, 0.85],
  rate: RATE,
  release: 0.25,
  vibrato: 13,
  render(midi, dynamic, random) {
    const height = saturate(along(midi, 47, 86));
    const seconds = lerp(4.6, 2.8, height);
    const tone = {
      sustain: lerp(8, 4.2, height),
      treble: lerp(1.5, 0.7, height),
      position: 0.2 - 0.06 * dynamic,
      brightness: 1500 + 3000 * dynamic,
    };
    const string = twinString(midi, seconds, tone, 0.5, RATE, random);
    addTouch(string, 0.002, 0.1 + 0.2 * dynamic, RATE, random);
    const pickup = string.slice();
    add(pickup, string, -0.75, Math.round((0.23 * RATE) / hertz(midi)));
    filter(pickup, highpass(110, 0.7, RATE));
    filter(pickup, peaking(480, 0.8, -3, RATE));
    filter(pickup, peaking(2700, 0.9, 5, RATE));
    overdrive(finish(pickup, RATE, 0.2, 0.5), 1.5 + dynamic);
    filter(pickup, lowpass(5600, 0.7, RATE));
    return finish(pickup, RATE, 0.14, 0.9);
  },
};

// Round flat-wound bass, muted with the palm.
export const bass: Instrument = {
  notes: noteRange(26, 58, 4),
  dynamics: [0.7],
  rate: RATE,
  release: 0.09,
  render(midi, dynamic, random) {
    const height = saturate(along(midi, 26, 58));
    const tone = {
      sustain: lerp(4.4, 2.4, height),
      treble: lerp(0.2, 0.16, height),
      position: 0.19,
      brightness: 850 + 500 * dynamic,
    };
    const string = twinString(midi, lerp(2.8, 2, height), tone, 0.4, RATE, random);
    addTouch(string, 0.006, 0.12, RATE, random);
    filter(string, peaking(95, 0.8, 3, RATE));
    overdrive(finish(string, RATE, 0.24, 0.5), 1.7);
    filter(string, peaking(700, 0.7, 4, RATE));
    filter(string, lowpass(2300, 0.6, RATE));
    filter(string, highpass(32, 0.7, RATE));
    return finish(string, RATE, 0.2, 0.6);
  },
};
