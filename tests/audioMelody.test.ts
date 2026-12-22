import { describe, expect, it } from 'vitest';
import { trickFigure } from '@src/audio/cues/figures';
import { INSTRUMENTS } from '@src/audio/instruments/band';
import { createArranger } from '@src/audio/music/arranger';
import { buildForm, chordAtBeat } from '@src/audio/music/form';
import { parseMelody } from '@src/audio/music/melody';
import { SCORES } from '@src/audio/music/pieces';
import type { LayerId, Note, Score } from '@src/audio/music/score';
import { pitchName } from '@src/audio/music/theory';

const scores = Object.values(SCORES);
const ALL: LayerId[] = ['pad', 'picking', 'bass', 'percussion', 'lead'];

function write(score: Score, bars: number, layers: LayerId[], seed = 1): Note[][] {
  const arranger = createArranger(score, buildForm(score), seed);
  const ages = new Map(layers.map((layer) => [layer, 4]));
  return Array.from({ length: bars }, (_, bar) => arranger.write(bar, ages));
}

describe('notation', () => {
  it('reads lengths, rests, holds and slides', () => {
    expect(parseMelody('-:1 A4:1/2 /D5:5/2 | =:1 ~B4:3')).toEqual([
      { bar: 0, beat: 1, length: 0.5, midi: 69, slide: 0 },
      { bar: 0, beat: 1.5, length: 3.5, midi: 74, slide: -2 },
      { bar: 1, beat: 1, length: 3, midi: 71, slide: 2 },
    ]);
  });

  it('refuses a bar that is not full', () => {
    expect(() => parseMelody('A4:3')).toThrow('Bar of 3 beats');
    expect(() => parseMelody('A4')).toThrow('Unknown note');
  });
});

describe('pieces', () => {
  it('last at least sixteen different bars of harmony', () => {
    for (const { id, form, sections } of scores) {
      const bars = [...new Set(form)].flatMap((name) => sections[name].chords.split('|'));
      expect(bars.length, id).toBeGreaterThanOrEqual(16);
      expect(form.length * 8, id).toBeGreaterThanOrEqual(32);
    }
  });

  it('have melodies of four bars that leave room to breathe', () => {
    for (const { id, sections } of scores) {
      for (const phrase of Object.values(sections).flatMap(({ lead }) => lead.flat())) {
        expect(phrase.split('|'), `${id}: ${phrase}`).toHaveLength(4);
        const sung = parseMelody(phrase).reduce((sum, { length }) => sum + length, 0);
        expect(sung, `${id}: ${phrase}`).toBeLessThanOrEqual(16);
      }
    }
  });

  it('never hold a note of the melody a semitone above the chord', () => {
    for (const score of scores) {
      const form = buildForm(score);
      write(score, form.length * 3, ['lead']).forEach((notes, bar) => {
        for (const note of notes.filter(({ length }) => length >= 1.5)) {
          const { chord } = chordAtBeat(form[bar % form.length], note.beat);
          const pitch = note.midi % 12;
          const clashes = !chord.tones.includes(pitch) && chord.tones.includes((pitch + 11) % 12);
          expect(clashes, `${score.id} bar ${bar} ${chord.name} ${pitchName(note.midi)}`).toBe(
            false,
          );
        }
      });
    }
  });

  it('let nothing rub against the long notes of the melody', () => {
    for (const score of scores) {
      for (const notes of write(score, 96, ALL)) {
        const lead = notes.filter(({ layer, length }) => layer === 'lead' && length >= 1);
        const others = notes.filter(({ layer }) => layer === 'pad' || layer === 'picking');
        for (const long of lead) {
          for (const other of others) {
            const shared =
              Math.min(long.beat + long.length, other.beat + other.length) -
              Math.max(long.beat, other.beat);
            const distance = Math.abs(long.midi - other.midi);
            expect(shared > 0.4 && (distance === 1 || distance === 13)).toBe(false);
          }
        }
      }
    }
  });

  it('write every note inside its bar, in a playable range', () => {
    for (const score of scores) {
      for (const note of write(score, 64, ALL).flat()) {
        expect(note.beat).toBeGreaterThanOrEqual(0);
        expect(note.beat).toBeLessThan(4);
        expect(note.length).toBeGreaterThan(0);
        expect(note.velocity).toBeGreaterThan(0);
        expect(note.velocity).toBeLessThanOrEqual(1.05);
        expect(score.mix.has(note.instrument), `${score.id} ${note.instrument}`).toBe(true);
        const { notes, release } = INSTRUMENTS[note.instrument];
        if (release === undefined) continue;
        // Further than this from a rendered note, the speed change would be heard.
        const distance = Math.min(...notes.map((rendered) => Math.abs(rendered - note.midi)));
        expect(distance, `${score.id} ${note.instrument} ${note.midi}`).toBeLessThanOrEqual(4);
      }
    }
  });

  it('are the same for the same seed, and change with it and from one turn to the next', () => {
    for (const score of scores) {
      const bars = score.form.length * 8;
      const first = write(score, bars * 2, ALL, 5);
      expect(write(score, bars * 2, ALL, 5)).toEqual(first);
      expect(write(score, bars * 2, ALL, 6)).not.toEqual(first);
      expect(first.slice(bars)).not.toEqual(first.slice(0, bars));
    }
  });
});

describe('trick figure', () => {
  it('climbs higher and longer with strength', () => {
    const weak = trickFigure(0);
    const strong = trickFigure(1);
    expect(strong.length).toBeGreaterThan(weak.length);
    for (const figure of [weak, strong]) {
      const ranks = figure.map(([rank]) => rank);
      expect(ranks).toEqual(ranks.toSorted((a, b) => a - b));
    }
    expect(Math.max(...strong.map(([rank]) => rank))).toBeGreaterThan(
      Math.max(...weak.map(([rank]) => rank)),
    );
  });
});
