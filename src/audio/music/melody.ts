import { parsePitch } from './theory';

export interface MelodyNote {
  // Bar and beat where the note starts.
  bar: number;
  beat: number;
  length: number;
  midi: number;
  slide: number;
}

const SLIDES: Record<string, number> = { '/': -2, '~': 2 };

function parseLength(text: string): number {
  const [numerator, denominator = '1'] = text.split('/');
  return Number(numerator) / Number(denominator);
}

// "-:1 A4:1/2 /D5:5/2 | =:1 ..." is a list of pitch:beats, with "-" for a rest, "=" to hold the
// previous note, "/" to slide up into a note and "~" to slide down.
export function parseMelody(text: string): MelodyNote[] {
  const notes: MelodyNote[] = [];
  for (const [bar, content] of text.split('|').entries()) {
    let beat = 0;
    for (const token of content.trim().split(/\s+/)) {
      const match = /^([/~]?)([^:]+):([\d/]+)$/.exec(token);
      if (!match) throw new Error(`Unknown note: ${token}`);
      const [, prefix, pitch, duration] = match;
      const length = parseLength(duration);
      const last = notes.at(-1);
      if (pitch === '=' && last) last.length += length;
      else if (pitch !== '-') {
        notes.push({ bar, beat, length, midi: parsePitch(pitch), slide: SLIDES[prefix] ?? 0 });
      }
      beat += length;
    }
    if (Math.abs(beat - 4) > 0.001) throw new Error(`Bar of ${beat} beats: ${content}`);
  }
  return notes;
}
