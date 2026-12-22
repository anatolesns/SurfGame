import { chordAtBeat, type VoicedChord } from '@src/audio/music/form';
import type { Note } from '@src/audio/music/score';
import type { Random } from '@src/core/random';
import { type BarContext, pick } from './part';

// Leads into the next bass note by a step, inside the harmony when possible.
function approach(from: VoicedChord, to: VoicedChord, random: Random): number {
  const steps = random() < 0.5 ? [-2, -1, 2, 1] : [2, 1, -2, -1];
  const tones = [...from.chord.tones, ...to.chord.tones];
  const step = steps.find((s) => tones.includes((to.bass + s + 12) % 12)) ?? -1;
  return to.bass + step;
}

// "R" root, "r" the octave above, "F" fifth, "A" approach to the next chord, "-" hold, "." rest.
export function writeBass({ score, bar, next, random }: BarContext): Note[] {
  const tokens = pick(score.bass.patterns, random).split(' ');
  const step = 4 / tokens.length;
  const notes: Note[] = [];
  let ringing = false;
  tokens.forEach((token, i) => {
    const beat = i * step;
    const chord = chordAtBeat(bar, beat);
    const last = notes.at(-1);
    // A new chord cannot be ignored, even when the pattern holds.
    const changes = i > 0 && chord.beat === beat;
    if (token === '-' && ringing && last && !changes) {
      last.length += step;
      return;
    }
    ringing = token !== '.' || changes;
    if (!ringing) return;
    const fifth = chord.bass + (chord.bass - score.bass.low > 7 ? -5 : 7);
    const pitches: Record<string, number> = {
      r: chord.bass + 12,
      F: chord.chord.bass === chord.chord.tones[0] ? fifth : chord.bass,
      A: approach(chord, next.chords[0], random),
    };
    notes.push({
      layer: 'bass',
      instrument: 'bass',
      beat,
      length: step,
      midi: changes ? chord.bass : (pitches[token] ?? chord.bass),
      velocity: (i === 0 ? 0.8 : token === 'A' ? 0.6 : 0.68) + 0.06 * (random() - 0.5),
      slide: 0,
    });
  });
  return notes;
}
