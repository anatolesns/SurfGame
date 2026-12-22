import { type Chord, chordLadder } from '@src/audio/music/theory';

// Notes of a musical cue: [rank on the ladder of the chord, step of the beat grid, velocity].
export type Figure = [number, number, number][];

export const TAKEOFF: Figure = [
  [0, 0, 0.55],
  [2, 2, 0.5],
  [4, 4, 0.6],
];

export const LAUNCH: Figure = [
  [1, 0, 0.45],
  [4, 1, 0.55],
];

export const RELEASE: Figure = [
  [0, 0, 0.75],
  [2, 1, 0.65],
  [3, 2, 0.7],
  [5, 3, 0.8],
];

export const FALL: Figure = [
  [3, 0, 0.4],
  [1, 2, 0.35],
  [0, 4, 0.3],
];

// Three pick-up notes, a step back, and a leap to a chord that rings.
export const GOAL: Figure = [
  [2, 0, 0.6],
  [3, 1, 0.55],
  [4, 2, 0.65],
  [3, 3, 0.5],
  [0, 4, 0.5],
  [2, 4, 0.5],
  [6, 4, 0.9],
];

// Climbs more steps, from higher, when the trick is better.
export function trickFigure(strength: number): Figure {
  const count = 3 + Math.round(3 * strength);
  const start = Math.round(3 * strength);
  return Array.from({ length: count }, (_, i) => [start + i, i, 0.45 + (0.35 * (i + 1)) / count]);
}

// The chord spread upward, without the notes that would rub once they all ring together. The third
// and the seventh tell the color, so they are kept first, and the bass already plays the root. All
// the effects climb the same ladder: two at once are always in tune.
export function openLadder(chord: Chord, low: number, high: number): number[] {
  const [root, third, fifth, ...colors] = chord.tones;
  const tones: number[] = [];
  for (const tone of [third, ...colors.slice(0, 1), fifth, ...colors.slice(1), root]) {
    const rubs = tones.some((other) => [1, 11].includes(Math.abs(tone - other)));
    if (!rubs) tones.push(tone);
  }
  return chordLadder({ ...chord, tones }, low, high);
}
