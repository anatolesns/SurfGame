import type { Random } from '@src/core/random';
import type { Library } from '@src/audio/library';
import { createChannel } from '@src/audio/music/channel';
import type { Harmony } from '@src/audio/music/player';
import { createVoices } from '@src/audio/music/voice';
import type { Mixer } from '@src/audio/mixer';
import { createControl } from '@src/audio/params';
import { openLadder } from './figures';
import type { Shots } from './shots';
import { tuned } from './tuning';

export interface Halo {
  update(tube: number, now: number): void;
}

// What the barrel sings: distant voices on the chord of the music, over a slow heartbeat.
export function createHalo(
  context: BaseAudioContext,
  library: Library,
  shots: Shots,
  harmony: Harmony,
  out: Mixer['notes'],
  random: Random,
): Halo {
  const dry = new GainNode(context, { gain: 0 });
  const hall = new GainNode(context, { gain: 0 });
  dry.connect(out.dry);
  hall.connect(out.hall);
  const settings = { level: -15.5, pan: 0, reverb: 0.8 };
  const { inputs } = createChannel(context, settings, true, 1, { dry, hall });
  const voices = createVoices(context, library, random);
  const controls = [createControl(dry.gain), createControl(hall.gain)];
  let next = 0;

  // One breath of the choir and one beat of the heart, until `end`.
  function breathe(time: number, end: number) {
    const chord = harmony.chordAt(time + 0.01);
    for (const midi of openLadder(chord, 57, 81).slice(0, 4)) {
      const seconds = end - time;
      voices.play({ instrument: 'choir', midi, velocity: 0.7, time, seconds }, inputs);
    }
    const speed = tuned(chord.bass, 38);
    shots.play({ effect: 'thump', gain: 0.27, time, speed }, dry);
    shots.play({ effect: 'thump', gain: 0.15, time: time + 0.27, speed }, dry);
  }

  return {
    update(tube, now) {
      for (const control of controls) control.set(tube ** 1.4, now, 0.07);
      if (tube < 0.04) {
        next = 0;
        return;
      }
      // The first breath does not wait for the beat.
      next = Math.max(next, now);
      while (next < now + 0.3) {
        const end = harmony.snap(next + 0.5, 2);
        breathe(next, end);
        next = end;
      }
    },
  };
}
