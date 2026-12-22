import { describe, expect, it } from 'vitest';
import {
  FALL,
  GOAL,
  LAUNCH,
  openLadder,
  RELEASE,
  TAKEOFF,
  trickFigure,
} from '@src/audio/cues/figures';
import { tuned } from '@src/audio/cues/tuning';
import { buildForm } from '@src/audio/music/form';
import { SCORES } from '@src/audio/music/pieces';
import { chordLadder, parseChord, parsePitch, pitchName } from '@src/audio/music/theory';
import { makeRoom, voiceProgression } from '@src/audio/music/voicing';

const scores = Object.values(SCORES);

function gaps(notes: number[]): number[] {
  return notes.slice(1).map((note, i) => note - notes[i]);
}

describe('theory', () => {
  it('reads pitches', () => {
    expect(parsePitch('C4')).toBe(60);
    expect(parsePitch('F#3')).toBe(54);
    expect(parsePitch('Bb2')).toBe(46);
    expect(pitchName(parsePitch('F#3'))).toBe('F#3');
    expect(() => parsePitch('H2')).toThrow();
  });

  it('reads chords, with a foreign bass too', () => {
    expect(parseChord('Dmaj9').tones).toEqual([2, 6, 9, 1, 4]);
    expect(parseChord('Bm7').tones).toEqual([11, 2, 6, 9]);
    expect(parseChord('G/B')).toMatchObject({ bass: 11, tones: [7, 11, 2] });
    expect(() => parseChord('Dfoo')).toThrow();
  });

  it('spreads a chord over a range', () => {
    expect(chordLadder(parseChord('C'), 60, 72)).toEqual([60, 64, 67, 72]);
  });
});

describe('voicing', () => {
  it('keeps the color of every chord, without clusters', () => {
    for (const score of scores) {
      for (const bar of buildForm(score)) {
        for (const { chord, pad, picking } of bar.chords) {
          for (const voicing of [pad, picking]) {
            const classes = voicing.map((note) => note % 12);
            expect(classes, `${score.id} ${chord.name}`).toContain(chord.tones[1]);
            expect(Math.min(...gaps(voicing)), `${score.id} ${chord.name}`).toBeGreaterThan(1);
          }
        }
      }
    }
  });

  it('moves gently from chord to chord, and back to the start', () => {
    for (const score of scores) {
      const chords = buildForm(score).flatMap((bar) => bar.chords);
      const moves = chords.flatMap(({ pad }, i) =>
        chords[(i + 1) % chords.length].pad.map((note, voice) => Math.abs(note - pad[voice])),
      );
      const mean = moves.reduce((sum, move) => sum + move, 0) / moves.length;
      expect(mean, score.id).toBeLessThan(2.2);
      expect(Math.max(...moves), score.id).toBeLessThanOrEqual(9);
    }
  });

  it('gives the same voicing to a chord that stays', () => {
    const chords = ['Dmaj9', 'Dmaj9', 'Em9', 'A9sus4'].map(parseChord);
    const [first, second] = voiceProgression(chords, { size: 4, low: 50, high: 70 });
    expect(second).toEqual(first);
  });

  it('steps aside for the melody', () => {
    const chord = parseChord('Gmaj7');
    // The melody holds a G: the F# below it would rub.
    const moved = makeRoom([59, 62, 66], chord, [67]);
    expect(moved).toHaveLength(3);
    for (const note of moved) {
      expect([1, 13]).not.toContain(Math.abs(note - 67));
      expect(chord.tones).toContain(note % 12);
    }
    expect(makeRoom([59, 62, 66], chord, [74])).toEqual([59, 62, 66]);
  });
});

describe('tuning of the effects', () => {
  const chords = scores.flatMap((score) =>
    buildForm(score).flatMap((bar) => bar.chords.map(({ chord }) => chord)),
  );

  it('never lets two effects rub, wherever each one starts', () => {
    for (const chord of chords) {
      const notes = [55, 57, 62, 64, 67, 74, 76].flatMap((low) => openLadder(chord, low, low + 36));
      const together = [...new Set(notes)].sort((a, b) => a - b);
      expect(Math.min(...gaps(together)), chord.name).toBeGreaterThan(1);
    }
  });

  it('has a note for every step of every figure', () => {
    const figures = [TAKEOFF, LAUNCH, RELEASE, FALL, GOAL, trickFigure(0), trickFigure(1)];
    const highest = Math.max(...figures.flat().map(([rank]) => rank));
    for (const chord of chords) {
      expect(openLadder(chord, 62, 98).length, chord.name).toBeGreaterThan(highest);
    }
  });

  it('shifts a sound by half an octave at most', () => {
    for (let pitchClass = 0; pitchClass < 12; pitchClass++) {
      const semitones = 12 * Math.log2(tuned(pitchClass, 38));
      expect(Math.abs(semitones)).toBeLessThanOrEqual(6.001);
      expect((((38 + Math.round(semitones) - pitchClass) % 12) + 12) % 12).toBe(0);
    }
  });
});
