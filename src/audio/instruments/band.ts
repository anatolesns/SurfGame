import { createRandom } from '@src/core/random';
import type { Steps } from '@src/audio/dsp/steps';
import { bass, electric, nylon, ukulele } from './guitars';
import type { Instrument } from './instrument';
import { bell, electricPiano, kalimba } from './keys';
import { brush, conga, kick, ride, rim, shaker, swirl } from './kit';
import { choir, glassPad, warmPad } from './pads';

export const DRUMS = ['kick', 'shaker', 'rim', 'brush', 'swirl', 'conga', 'ride'] as const;

export type InstrumentId =
  | 'nylon'
  | 'ukulele'
  | 'electric'
  | 'bass'
  | 'electricPiano'
  | 'bell'
  | 'kalimba'
  | 'warmPad'
  | 'glassPad'
  | 'choir'
  | DrumId;

export type DrumId = (typeof DRUMS)[number];

export const INSTRUMENTS: Record<InstrumentId, Instrument> = {
  nylon,
  ukulele,
  electric,
  bass,
  electricPiano,
  bell,
  kalimba,
  warmPad,
  glassPad,
  choir,
  kick,
  shaker,
  rim,
  brush,
  swirl,
  conga,
  ride,
};

// One take per note and per dynamic, notes first.
export function* renderInstrument(id: InstrumentId): Steps<Float32Array[]> {
  const { notes, dynamics, render } = INSTRUMENTS[id];
  const random = createRandom(notes[0] * 131 + notes.length);
  const takes: Float32Array[] = [];
  for (const note of notes) {
    for (const dynamic of dynamics) {
      takes.push(render(note, dynamic, random));
      yield;
    }
  }
  return takes;
}
