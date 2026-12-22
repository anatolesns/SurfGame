import { type Chord, chordLadder } from './theory';

export interface VoicingRange {
  // Number of notes.
  size: number;
  low: number;
  high: number;
}

function* combinations(ladder: number[], size: number, start = 0): Generator<number[]> {
  if (size === 0) {
    yield [];
    return;
  }
  for (let i = start; i <= ladder.length - size; i++) {
    for (const rest of combinations(ladder, size - 1, i + 1)) yield [ladder[i], ...rest];
  }
}

// How bad a voicing sounds by itself: missing colors, mud in the low register, harsh intervals.
function roughness(notes: number[], chord: Chord): number {
  const classes = new Set(notes.map((note) => note % 12));
  const [, third, , seventh, ninth] = chord.tones;
  let cost = 5 * (notes.length - classes.size);
  if (!classes.has(third)) cost += 14;
  if (seventh !== undefined && !classes.has(seventh)) cost += 9;
  if (ninth !== undefined && !classes.has(ninth)) cost += 3;
  for (let i = 1; i < notes.length; i++) {
    const gap = notes[i] - notes[i - 1];
    if (gap === 1) cost += 12;
    if (gap > 9) cost += 2 * (gap - 9);
    if (notes[i - 1] < 52 && gap < 5) cost += 5;
    for (let j = 0; j < i; j++) if (notes[i] - notes[j] === 13) cost += 12;
  }
  return cost;
}

interface Voicing {
  notes: number[];
  // What it costs by itself, before counting how far the voices move.
  cost: number;
}

// The voicings of a chord worth considering.
function voicingsOf(chord: Chord, range: VoicingRange): Voicing[] {
  const center = (range.low + range.high) / 2;
  const all: Voicing[] = [];
  for (const notes of combinations(chordLadder(chord, range.low, range.high), range.size)) {
    const middle = notes.reduce((sum, note) => sum + note, 0) / notes.length;
    all.push({ notes, cost: roughness(notes, chord) + 0.5 * Math.abs(middle - center) });
  }
  const best = Math.min(...all.map(({ cost }) => cost));
  return all.filter(({ cost }) => cost < best + 16);
}

// The one that moves least from the previous voicing while keeping the colors of the chord.
function smoothest(voicings: Voicing[], previous?: number[]): number[] {
  const total = ({ notes, cost }: Voicing) =>
    notes.reduce((sum, note, i) => sum + 0.8 * Math.abs(note - (previous?.[i] ?? note)), cost);
  return voicings.reduce((best, voicing) => (total(voicing) < total(best) ? voicing : best)).notes;
}

// Voices a progression that loops: the second turn starts from where the first one ended.
export function voiceProgression(chords: Chord[], range: VoicingRange): number[][] {
  const known = new Map(chords.map((chord) => [chord.name, chord]));
  const voicings = new Map([...known].map(([name, chord]) => [name, voicingsOf(chord, range)]));
  let previous: number[] | undefined;
  let result: number[][] = [];
  for (let turn = 0; turn < 2; turn++) {
    result = chords.map(({ name }) => (previous = smoothest(voicings.get(name) ?? [], previous)));
  }
  return result;
}

// A semitone, or a semitone and an octave: the only intervals that hurt here.
function rubs(a: number, b: number): boolean {
  const distance = Math.abs(a - b);
  return distance === 1 || distance === 13;
}

// Moves the voices that would rub against the melody to the nearest free note of the chord.
export function makeRoom(voicing: number[], chord: Chord, melody: number[]): number[] {
  const result = [...voicing];
  for (const [i, note] of voicing.entries()) {
    if (!melody.some((other) => rubs(note, other))) continue;
    const options = chordLadder(chord, note - 7, note + 6).filter(
      (option) =>
        !melody.some((other) => rubs(option, other)) &&
        !result.some((other, j) => j !== i && Math.abs(option - other) < 2),
    );
    options.sort((a, b) => Math.abs(a - note) - Math.abs(b - note));
    if (options.length > 0) result[i] = options[0];
  }
  return result.sort((a, b) => a - b);
}
