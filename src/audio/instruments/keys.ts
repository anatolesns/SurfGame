import { lerp, saturate } from '@src/core/math';
import { addPartial } from '@src/audio/dsp/partials';
import { along, finish, hertz, type Instrument, noteRange } from './instrument';

const KEYS_RATE = 24000;
const BELL_RATE = 48000;

// Amplitude lost per sample for a given 60 dB decay time.
function fading(seconds: number, rate: number): number {
  return 10 ** (-3 / (seconds * rate));
}

// Electric piano by frequency modulation: a round tone that barks when played hard, and the ping
// of the metal tine.
export const electricPiano: Instrument = {
  notes: noteRange(40, 88, 4),
  dynamics: [0.35, 0.8],
  rate: KEYS_RATE,
  release: 0.3,
  render(midi, dynamic) {
    const height = saturate(along(midi, 40, 88));
    const step = (2 * Math.PI * hertz(midi)) / KEYS_RATE;
    const tine = Math.max(3, Math.min(14, Math.floor(5600 / hertz(midi))));
    const out = new Float32Array(Math.round(lerp(4.4, 2.2, height) * KEYS_RATE));
    const toneFade = fading(lerp(8, 3, height), KEYS_RATE);
    const barkFade = fading(lerp(2.6, 1.1, height), KEYS_RATE);
    const tineFade = fading(lerp(0.9, 0.4, height), KEYS_RATE);
    let tone = 1;
    let bark = lerp(0.55, 0.12, height) + 1.7 * dynamic * dynamic * lerp(1, 0.45, height);
    let ping = 0.2 + 0.9 * dynamic;
    for (let i = 0; i < out.length; i++) {
      const phase = step * i;
      const modulator = Math.sin(phase + 0.35);
      out[i] =
        tone * Math.sin(phase + bark * modulator) +
        0.28 * ping * Math.sin(tine * phase) * Math.sin(phase + 0.5 * modulator) +
        0.16 * bark * Math.sin(2 * phase + 0.6);
      tone *= toneFade;
      bark *= barkFade;
      ping *= tineFade;
    }
    return finish(out, KEYS_RATE, 0.14, 0.8);
  },
};

// Soft metal bell: slightly stretched partials, the upper ones gone first.
export const bell: Instrument = {
  notes: noteRange(67, 100, 4),
  dynamics: [0.7],
  rate: BELL_RATE,
  release: 1.8,
  render(midi, _dynamic, random) {
    const seconds = lerp(4, 2.2, saturate(along(midi, 67, 100)));
    const out = new Float32Array(Math.round(seconds * BELL_RATE));
    for (const [ratio, level, life] of [
      [1, 1, 1],
      [2.003, 0.42, 0.62],
      [3.01, 0.2, 0.4],
      [4.17, 0.2, 0.26],
      [5.43, 0.09, 0.17],
      [6.8, 0.05, 0.12],
    ]) {
      const frequency = hertz(midi) * ratio;
      const decay = seconds * 1.15 * life;
      const phase = ratio > 1 ? 2 * Math.PI * random() : 0;
      addPartial(out, { frequency, gain: level, decay, phase }, BELL_RATE);
      // A quieter neighbour makes the sound shimmer.
      const neighbour = { frequency: frequency + 0.9 * ratio, gain: 0.3 * level, decay, phase };
      addPartial(out, neighbour, BELL_RATE);
    }
    return finish(out, BELL_RATE, 0.12, 0.8);
  },
};

// Thumb piano: a round tine over a small wooden box.
export const kalimba: Instrument = {
  notes: noteRange(60, 96, 4),
  dynamics: [0.7],
  rate: KEYS_RATE,
  release: 0.8,
  render(midi, _dynamic, random) {
    const seconds = lerp(2.2, 1.2, saturate(along(midi, 60, 96)));
    const out = new Float32Array(Math.round(seconds * KEYS_RATE));
    const frequency = hertz(midi);
    for (const partial of [
      { frequency, gain: 1, decay: seconds * 0.95 },
      { frequency: 2 * frequency, gain: 0.07, decay: seconds * 0.5 },
      { frequency: 5.42 * frequency, gain: 0.22 + 0.05 * random(), decay: 0.16 },
      { frequency: 8.6 * frequency, gain: 0.07, decay: 0.07 },
      { frequency: 190, gain: 0.35, decay: 0.07 },
    ]) {
      addPartial(out, partial, KEYS_RATE);
    }
    return finish(out, KEYS_RATE, 0.14, 0.4);
  },
};
