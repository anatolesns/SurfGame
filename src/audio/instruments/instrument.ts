import type { Random } from '@src/core/random';
import { fade, rms, scale } from '@src/audio/dsp/level';

// A sampled instrument: a few notes rendered once, the others obtained by changing the speed.
export interface Instrument {
  // Rendered notes (MIDI), lowest first. For percussion, one entry per variant.
  notes: number[];
  // Rendered dynamics in [0, 1], softest first.
  dynamics: number[];
  rate: number;
  // Seconds a note takes to die once let go. Percussion has none and rings to its end.
  release?: number;
  // A looped sound, held as long as needed after rising for `attack` seconds.
  attack?: number;
  // Cents of vibrato that the finger adds to long notes.
  vibrato?: number;
  render(note: number, dynamic: number, random: Random): Float32Array;
}

export function hertz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function noteRange(low: number, high: number, step: number): number[] {
  return Array.from({ length: Math.ceil((high - low) / step) + 1 }, (_, i) => low + i * step);
}

// Position of a note between two others, to vary a setting along the neck. Not clamped.
export function along(midi: number, low: number, high: number): number {
  return (midi - low) / (high - low);
}

// Same loudness for every note of an instrument, without any click at either end.
export function finish(data: Float32Array, rate: number, level: number, tail: number) {
  fade(data, 0.0008 * rate, tail * rate);
  const body = rms(data, Math.round(0.01 * rate), Math.min(data.length, Math.round(0.3 * rate)));
  return scale(data, level / Math.max(1e-6, body));
}
