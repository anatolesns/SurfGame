import { createRandom, type Random } from '@src/core/random';
import { createArranger } from './arranger';
import { chordAtBeat, type FormBar } from './form';
import { createLayers } from './layers';
import type { LayerId, Note, Score } from './score';
import type { Chord } from './theory';

export interface TimedNote extends Note {
  // Seconds, on the clock given to advance().
  time: number;
  seconds: number;
}

export interface Sequencer {
  // Notes that start before `horizon` and were not returned yet, in order.
  advance(now: number, horizon: number, flow: number): TimedNote[];
  chordAt(time: number): Chord;
  // First instant after `time` on a grid of `beats`.
  snap(time: number, beats: number): number;
}

// How far from the grid each layer plays, in seconds: [constant delay, spread].
const FEEL: Record<LayerId, [number, number]> = {
  pad: [0, 0],
  picking: [0.002, 0.007],
  bass: [0.004, 0.004],
  percussion: [0.003, 0.004],
  lead: [0.01, 0.012],
};

// Moves the second half of each cell of `unit` beats later (or earlier).
export function swung(beat: number, { unit, ratio }: Score['swing']): number {
  const cell = Math.floor(beat / unit + 1e-6);
  const x = beat / unit - cell;
  const warped = x < 0.5 ? 2 * ratio * x : ratio + 2 * (1 - ratio) * (x - 0.5);
  return (cell + warped) * unit;
}

export function createSequencer(
  score: Score,
  form: FormBar[],
  seed: number,
  start: number,
): Sequencer {
  const arranger = createArranger(score, form, seed);
  const layers = createLayers();
  const beatSeconds = 60 / score.tempo;
  const barSeconds = 4 * beatSeconds;
  // Time of bar 0: it moves when the clock jumped, so that the music resumes where it stopped.
  let origin = start;
  let written = 0;
  let queue: TimedNote[] = [];

  function timed(note: Note, bar: number, random: Random): TimedNote {
    const [delay, spread] = FEEL[note.layer];
    const beat = swung(note.beat, score.swing);
    const shift = delay + spread * (2 * random() - 1);
    const time = origin + bar * barSeconds + beat * beatSeconds + shift;
    return { ...note, time: Math.max(origin, time), seconds: note.length * beatSeconds };
  }

  return {
    advance(now, horizon, flow) {
      const late = now - (queue[0]?.time ?? origin + written * barSeconds);
      if (late > 0) {
        origin += late;
        queue = queue.map((note) => ({ ...note, time: note.time + late }));
      }
      while (origin + written * barSeconds < horizon + 0.05) {
        layers.nextBar(flow, written);
        const random = createRandom(seed ^ (written * 65537));
        const notes = arranger.write(written, layers.ages);
        queue.push(...notes.map((note) => timed(note, written, random)));
        queue.sort((a, b) => a.time - b.time);
        written++;
      }
      const ready = queue.filter((note) => note.time < horizon);
      queue = queue.slice(ready.length);
      return ready;
    },
    chordAt(time) {
      const beats = Math.max(0, (time - origin) / beatSeconds);
      return chordAtBeat(arranger.bar(Math.floor(beats / 4)), beats % 4).chord;
    },
    snap(time, beats) {
      const step = beats * beatSeconds;
      return origin + Math.ceil((time - origin) / step) * step;
    },
  };
}
