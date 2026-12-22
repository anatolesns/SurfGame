import type { Note, Score } from './score';
import { type Chord, parseChord } from './theory';
import { makeRoom, voiceProgression } from './voicing';

export interface VoicedChord {
  chord: Chord;
  // In beats, inside the bar.
  beat: number;
  length: number;
  bass: number;
  pad: number[];
  picking: number[];
}

export interface FormBar {
  // Rank in the form.
  index: number;
  section: string;
  // 0 to 7, inside the section.
  position: number;
  chords: VoicedChord[];
}

// Writes out the whole form once, with smooth voice leading from its last bar back to its first.
export function buildForm(score: Score): FormBar[] {
  const bars = score.form.flatMap((section) =>
    score.sections[section].chords.split('|').map((bar, position) => ({
      section,
      position,
      chords: bar.trim().split(/\s+/).map(parseChord),
    })),
  );
  const chords = bars.flatMap((bar) => bar.chords);
  const pads = voiceProgression(chords, score.pad.range);
  const pickings = voiceProgression(chords, score.picking.range);
  const { low } = score.bass;
  let index = 0;
  return bars.map((bar, rank) => ({
    ...bar,
    index: rank,
    chords: bar.chords.map((chord, i) => {
      const length = 4 / bar.chords.length;
      const bass = low + ((chord.bass - low + 120) % 12);
      const voiced = { bass, pad: pads[index], picking: pickings[index] };
      index++;
      return { chord, beat: i * length, length, ...voiced };
    }),
  }));
}

export function chordAtBeat(bar: FormBar, beat: number): VoicedChord {
  return bar.chords.findLast((chord) => chord.beat <= beat + 0.001) ?? bar.chords[0];
}

// The same bar, with an accompaniment that steps aside for the long notes of the melody.
export function clearFor(melody: Note[], bar: FormBar): FormBar {
  const chords = bar.chords.map((voiced) => {
    const end = voiced.beat + voiced.length;
    const held = melody
      .filter(
        (note) => note.length > 0.7 && note.beat < end && note.beat + note.length > voiced.beat,
      )
      .map(({ midi }) => midi);
    const picking = makeRoom(voiced.picking, voiced.chord, held);
    // The pad gives way to everyone.
    return { ...voiced, picking, pad: makeRoom(voiced.pad, voiced.chord, [...held, ...picking]) };
  });
  return { ...bar, chords };
}
