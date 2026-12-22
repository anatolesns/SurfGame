import { describe, expect, it } from 'vitest';
import { createRandom } from '@src/core/random';
import { buildForm } from '@src/audio/music/form';
import { createLayers } from '@src/audio/music/layers';
import { SCORES } from '@src/audio/music/pieces';
import { createSequencer, swung, type TimedNote } from '@src/audio/music/sequencer';

const LOOKAHEAD = 0.5;
const score = SCORES.zenith;
const form = buildForm(score);

function run(frames: number[], flow: (time: number) => number = () => 1): TimedNote[] {
  const sequencer = createSequencer(score, form, 3, 0);
  return frames.flatMap((now) => sequencer.advance(now, now + LOOKAHEAD, flow(now)));
}

function regular(seconds: number): number[] {
  return Array.from({ length: seconds * 60 }, (_, i) => i / 60);
}

describe('sequencer', () => {
  it('writes the same music whatever the frame rate', () => {
    const random = createRandom(4);
    const irregular = [0];
    while (irregular[irregular.length - 1] < 29.9) {
      irregular.push(irregular[irregular.length - 1] + 0.004 + 0.4 * random() ** 3);
    }
    const expected = run(regular(30)).filter(({ time }) => time < 29);
    const actual = run(irregular).filter(({ time }) => time < 29);
    expect(actual).toEqual(expected);
    expect(expected.length).toBeGreaterThan(200);
  });

  it('gives each note once, in order and ahead of time', () => {
    const sequencer = createSequencer(score, form, 3, 0);
    let last = -1;
    for (const now of regular(20)) {
      for (const { time } of sequencer.advance(now, now + LOOKAHEAD, 1)) {
        expect(time).toBeGreaterThanOrEqual(last);
        expect(time).toBeLessThan(now + LOOKAHEAD);
        expect(time).toBeGreaterThanOrEqual(now);
        last = time;
      }
    }
  });

  it('resumes where it stopped after a long freeze, without a burst of late notes', () => {
    const sequencer = createSequencer(score, form, 3, 0);
    for (const now of regular(5)) sequencer.advance(now, now + LOOKAHEAD, 1);
    const before = sequencer.chordAt(5).name;
    const burst = sequencer.advance(60, 60 + LOOKAHEAD, 1);
    expect(burst.length).toBeLessThan(20);
    for (const { time } of burst) expect(time).toBeGreaterThanOrEqual(60);
    expect(sequencer.chordAt(60).name).toBe(before);
  });

  it('tells the chord and the beat to the effects', () => {
    const sequencer = createSequencer(score, form, 3, 10);
    const beat = 60 / score.tempo;
    expect(sequencer.chordAt(10.1)).toBe(form[0].chords[0].chord);
    expect(sequencer.chordAt(10.1 + 4 * beat)).toBe(form[1].chords[0].chord);
    expect(sequencer.snap(10.01, 1)).toBeCloseTo(10 + beat);
    expect(sequencer.snap(10.01, 0.25)).toBeCloseTo(10 + beat / 4);
  });

  it('delays the off-beats only', () => {
    const swing = { unit: 1, ratio: 0.6 };
    expect(swung(2, swing)).toBeCloseTo(2);
    expect(swung(2.5, swing)).toBeCloseTo(2.6);
    expect(swung(3, swing)).toBeCloseTo(3);
  });
});

describe('layers', () => {
  const names = (flows: number[]) => {
    const layers = createLayers();
    return flows.map((flow, bar) => {
      layers.nextBar(flow, bar);
      return [...layers.ages.keys()];
    });
  };

  it('come in one per bar, in order', () => {
    const history = names([1, 1, 1, 1]);
    expect(history[0]).toEqual(['pad', 'picking', 'bass']);
    expect(history[1]).toEqual(['pad', 'picking', 'bass', 'percussion']);
    expect(history[2]).toEqual(['pad', 'picking', 'bass', 'percussion', 'lead']);
  });

  it('do not flicker around a threshold', () => {
    const history = names([0.2, 0.15, 0.2, 0.15, 0.1, 0.05]);
    expect(history.slice(0, 5).every((layers) => layers.includes('bass'))).toBe(true);
    expect(history[5]).not.toContain('bass');
  });

  it('start on bar lines', () => {
    const bar = (4 * 60) / score.tempo;
    const notes = run(regular(12), (time) => (time < 4 ? 0 : 1));
    const [first] = notes.filter(({ layer }) => layer === 'bass');
    expect(first.time % bar).toBeLessThan(0.05);
  });
});
