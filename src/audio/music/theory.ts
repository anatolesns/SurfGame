// Pitches are MIDI numbers (C4 = 60), pitch classes go from 0 (C) to 11 (B).
const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

// Semitones above the root: root, third or fourth, fifth, seventh or sixth, then the colors.
const QUALITIES: Record<string, number[]> = {
  '': [0, 4, 7],
  add9: [0, 4, 7, 14],
  '69': [0, 4, 7, 9, 14],
  maj7: [0, 4, 7, 11],
  maj9: [0, 4, 7, 11, 14],
  'maj9#11': [0, 4, 7, 11, 14, 18],
  '7': [0, 4, 7, 10],
  '9': [0, 4, 7, 10, 14],
  '13': [0, 4, 7, 10, 14, 21],
  '7b9': [0, 4, 7, 10, 13],
  '7sus4': [0, 5, 7, 10],
  '9sus4': [0, 5, 7, 10, 14],
  m6: [0, 3, 7, 9],
  m7: [0, 3, 7, 10],
  m9: [0, 3, 7, 10, 14],
  m11: [0, 3, 7, 10, 14, 17],
};

export interface Chord {
  name: string;
  bass: number;
  // Pitch classes in the order of QUALITIES.
  tones: number[];
}

// Semitones above C, from -1 (Cb) to 12 (B#).
function letterOffset(name: string): number {
  const accidental = name.endsWith('#') ? 1 : name.endsWith('b') ? -1 : 0;
  return LETTERS[name[0]] + accidental;
}

// "F#4" -> 66
export function parsePitch(name: string): number {
  const match = /^([A-G][#b]?)(\d)$/.exec(name);
  if (!match) throw new Error(`Unknown pitch: ${name}`);
  return 12 * (Number(match[2]) + 1) + letterOffset(match[1]);
}

export function pitchName(midi: number): string {
  return `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

// "Gmaj9", "A9sus4", "A/G"
export function parseChord(name: string): Chord {
  const match = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name);
  const quality = match && QUALITIES[match[2]];
  if (!match || !quality) throw new Error(`Unknown chord: ${name}`);
  const root = letterOffset(match[1]) + 12;
  return {
    name,
    bass: (match[3] ? letterOffset(match[3]) + 12 : root) % 12,
    tones: quality.map((interval) => (root + interval) % 12),
  };
}

// Every note of the chord inside a range, lowest first.
export function chordLadder(chord: Chord, low: number, high: number): number[] {
  const ladder: number[] = [];
  for (let midi = low; midi <= high; midi++) if (chord.tones.includes(midi % 12)) ladder.push(midi);
  return ladder;
}
