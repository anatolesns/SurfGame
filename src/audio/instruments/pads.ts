import { rms, scale } from '@src/audio/dsp/level';
import { padLoop, type PadTone } from '@src/audio/dsp/pad';
import { hertz, type Instrument, noteRange } from './instrument';

const RATE = 24000;

function pad(notes: number[], attack: number, release: number, tone: PadTone): Instrument {
  return {
    notes,
    dynamics: [0.7],
    rate: RATE,
    attack,
    release,
    render(midi, _dynamic, random) {
      const data = padLoop(hertz(midi), 65536, tone, RATE, random);
      return scale(data, 0.12 / rms(data));
    },
  };
}

function bump(frequency: number, center: number, width: number): number {
  const octaves = Math.log2(frequency / center) / width;
  return Math.exp(-octaves * octaves);
}

// Slow bowed strings heard through a wall.
export const warmPad = pad(noteRange(43, 79, 6), 0.9, 1.6, {
  partial: (rank, frequency) => rank ** -1.35 / (1 + (frequency / 1300) ** 3),
  spread: 26,
});

// Distant voices on "ooh", for the inside of the barrel.
export const choir = pad(noteRange(55, 85, 6), 0.5, 0.9, {
  partial: (rank, frequency) =>
    rank ** -0.6 *
    (0.09 / (1 + (frequency / 1500) ** 3) +
      bump(frequency, 420, 0.6) +
      0.5 * bump(frequency, 860, 0.35) +
      0.07 * bump(frequency, 2700, 0.3)),
  spread: 34,
});

// Hollow glass: few harmonics, almost still.
export const glassPad = pad(noteRange(43, 85, 6), 1.4, 2.4, {
  partial: (rank, frequency) =>
    ([0, 1, 0.34, 0.1, 0.2, 0.02, 0.07, 0, 0.05][rank] ?? 0) / (1 + (frequency / 2600) ** 2),
  spread: 11,
});
