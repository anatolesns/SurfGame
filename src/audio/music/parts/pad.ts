import type { Note } from '@src/audio/music/score';
import type { BarContext } from './part';

export function writePad({ score, bar }: BarContext): Note[] {
  return bar.chords.flatMap(({ beat, length, pad }) =>
    pad.map((midi, voice) => ({
      layer: 'pad',
      instrument: score.pad.instrument,
      beat,
      length,
      midi,
      // The inner voices stay behind.
      velocity: voice === pad.length - 1 ? 0.62 : voice === 0 ? 0.6 : 0.5,
      slide: 0,
    })),
  );
}
