import { createRandom } from '@src/core/random';
import { chordAtBeat } from '@src/audio/music/form';
import { type MelodyNote, parseMelody } from '@src/audio/music/melody';
import type { Note } from '@src/audio/music/score';
import { chordLadder } from '@src/audio/music/theory';
import type { BarContext } from './part';

// The melody of the current half section. The first time around, the theme is played as written.
function choosePhrase({ score, bar, cycle, seed }: BarContext): MelodyNote[] {
  const half = bar.position < 4 ? 0 : 1;
  const choices = score.sections[bar.section].lead[half];
  // Each half walks through its melodies in its own order, so that none comes back at once.
  const shift = Math.floor(createRandom(seed + 97 * bar.index)() * choices.length);
  return parseMelody(choices[cycle === 0 ? 0 : (cycle + shift) % choices.length]);
}

// The arc of the phrase: high and long notes lean in, short ones pass by.
function expression(note: MelodyNote, phrase: MelodyNote[]): number {
  const pitches = phrase.map(({ midi }) => midi);
  const low = Math.min(...pitches);
  const height = (note.midi - low) / Math.max(1, Math.max(...pitches) - low);
  return 0.56 + 0.18 * height + (note.length >= 1 ? 0.08 : 0) + (note.beat === 0 ? 0.04 : 0);
}

export function writeLead(context: BarContext): Note[] {
  const { score, bar, cycle, random } = context;
  const { instrument, double } = score.lead;
  const phrase = choosePhrase(context);
  // Once the theme is known, a second guitar sometimes joins, a sixth or so below.
  const duet = cycle > 0 && random() < 0.35;
  return phrase
    .filter((note) => note.bar === bar.position % 4)
    .flatMap((note) => {
      const { beat, midi } = note;
      const velocity = expression(note, phrase) + 0.06 * (random() - 0.5);
      const bend = note.length >= 1 && random() < 0.12 * Math.min(1, cycle) ? -1 : 0;
      const slide = note.slide || bend;
      const played = { layer: 'lead', beat, length: note.length + 0.08, slide } as const;
      const notes: Note[] = [{ ...played, instrument, midi, velocity }];
      if (double) {
        notes.push({ ...played, instrument: double, midi: midi + 12, velocity: 0.6 * velocity });
      }
      const { chord } = chordAtBeat(bar, beat);
      const plain = { ...chord, tones: chord.tones.slice(0, 4) };
      const [below] = duet && note.length >= 1 ? chordLadder(plain, midi - 9, midi - 3) : [];
      if (below) notes.push({ ...played, instrument, midi: below, velocity: 0.6 * velocity });
      return notes;
    });
}

// While the lead is silent, another instrument hums the long notes of the second half of a section.
export function writeSketch(context: BarContext): Note[] {
  const { score, bar, random } = context;
  if (bar.position < 4) return [];
  return choosePhrase(context)
    .filter((note) => note.bar === bar.position % 4 && note.length >= 1)
    .map(({ beat, length, midi }) => ({
      layer: 'picking',
      instrument: score.lead.sketch,
      beat,
      length: length + 0.2,
      midi,
      velocity: 0.42 + 0.08 * random(),
      slide: 0,
    }));
}
