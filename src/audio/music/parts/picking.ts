import { chordAtBeat, type VoicedChord } from '@src/audio/music/form';
import type { Note } from '@src/audio/music/score';
import { type BarContext, pick } from './part';

function thumbNote({ bass, chord }: VoicedChord, low: number, alternate: boolean): number {
  const root = low + ((bass - low + 120) % 12);
  // The alternate bass is the fifth above, or the octave when the chord is upside down.
  return alternate ? root + (chord.bass === chord.tones[0] ? 7 : 12) : root;
}

interface Stroke {
  // 0 for the thumb, then the voices of the chord.
  string: number;
  midi: number;
  velocity: number;
  // Beats after the first string.
  delay: number;
  muted?: boolean;
}

function strum(notes: number[], kind: string): Stroke[] {
  const soft = kind === 'd' || kind === 'u';
  const up = kind === 'U' || kind === 'u';
  const muted = kind === 'x';
  const strings = notes.map((midi, i) => ({ midi, string: i + 1 }));
  // An up-stroke only catches the first strings.
  const caught = up ? strings.slice(1).reverse() : strings;
  return caught.map((string, i) => ({
    ...string,
    velocity: (soft ? 0.34 : muted ? 0.42 : up ? 0.5 : 0.62) - 0.03 * i,
    delay: i * 0.022,
    muted,
  }));
}

// "T" and "t" are the thumb, digits the voices of the chord, "D U d u x" the strokes of a strum.
function play(token: string, chord: VoicedChord, low: number): Stroke[] {
  if (/^[DUdux]$/.test(token)) return strum(chord.picking, token);
  const rolled = token.length > 2;
  return [...token].map((symbol, i) => {
    const thumb = symbol === 'T' || symbol === 't';
    const string = thumb ? 0 : Number(symbol);
    return {
      string,
      midi: thumb ? thumbNote(chord, low, symbol === 't') : chord.picking[string - 1],
      velocity: thumb ? 0.6 : 0.36 + 0.04 * string,
      delay: rolled ? i * 0.045 : 0,
    };
  });
}

export function writePicking({ score, bar, ages, random }: BarContext): Note[] {
  const { instrument, thumb, calm, lively, ending } = score.picking;
  const closing = bar.position === 7 || (bar.position === 3 && random() < 0.4);
  const patterns = closing ? ending : ages.has('percussion') ? lively : calm;
  const tokens = pick(patterns, random).split(' ');
  const step = 4 / tokens.length;
  const notes: Note[] = [];
  const ringing = new Map<number, Note>();
  for (const [i, token] of tokens.entries()) {
    if (token === '.') continue;
    const beat = i * step;
    const chord = chordAtBeat(bar, beat);
    // A light swell along the bar keeps the hand human.
    const accent = (i === 0 ? 0.08 : 0) + 0.05 * Math.sin((Math.PI * beat) / 4);
    for (const stroke of play(token, chord, thumb)) {
      const start = beat + stroke.delay;
      const note: Note = {
        layer: 'picking',
        instrument,
        beat: start,
        length: stroke.muted ? 0.07 : Math.max(0.5, chord.beat + chord.length - start),
        midi: stroke.midi,
        velocity: stroke.velocity + accent + 0.08 * (random() - 0.5),
        slide: 0,
      };
      // A string plucked again stops its previous note.
      const previous = ringing.get(stroke.string);
      if (previous) previous.length = Math.min(previous.length, start - previous.beat);
      ringing.set(stroke.string, note);
      notes.push(note);
    }
  }
  return notes;
}
