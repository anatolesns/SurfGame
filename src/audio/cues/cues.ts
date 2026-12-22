import { lerp, saturate } from '@src/core/math';
import { type Random, randomBetween } from '@src/core/random';
import type { InstrumentId } from '@src/audio/instruments/band';
import type { Library } from '@src/audio/library';
import type { Mixer } from '@src/audio/mixer';
import { createChannel } from '@src/audio/music/channel';
import type { Harmony } from '@src/audio/music/player';
import { createVoices } from '@src/audio/music/voice';
import type { SoundCue } from '@src/audio/types';
import {
  FALL,
  type Figure,
  GOAL,
  LAUNCH,
  openLadder,
  RELEASE,
  TAKEOFF,
  trickFigure,
} from './figures';
import type { Shots } from './shots';
import { tuned } from './tuning';

export interface Cues {
  play(cue: SoundCue, strength: number, now: number): void;
}

// Instruments that the cues need in every piece.
export const CUE_INSTRUMENTS: InstrumentId[] = ['kalimba', 'bell', 'choir'];

export function createCues(
  context: BaseAudioContext,
  library: Library,
  shots: Shots,
  harmony: Harmony,
  mixer: Pick<Mixer, 'world' | 'notes' | 'interface'>,
  random: Random,
): Cues {
  const { world, notes } = mixer;
  const voices = createVoices(context, library, random);
  const channel = (level: number, reverb: number) =>
    createChannel(context, { level, pan: 0, reverb, echo: [0.32, 0.3, 0.2] }, false, 1, notes)
      .inputs;
  const channels = { kalimba: channel(-1, 0.45), bell: channel(-7, 0.8) };
  const last = new Map<SoundCue, number>();
  const sung = new Map<string, number>();

  // The first note answers at once, the others fall on the grid of the music.
  function sing(id: keyof typeof channels, figure: Figure, low: number, now: number) {
    const times = [now];
    for (const [rank, step, velocity] of figure) {
      while (times.length <= step) times.push(harmony.snap(times[times.length - 1] + 0.08));
      const time = times[step];
      const midi = openLadder(harmony.chordAt(time + 0.01), low, low + 36)[rank];
      // A trick comes with a snap or the way out of a barrel: a note they share is played once.
      const note = `${id} ${midi}`;
      if (Math.abs(time - (sung.get(note) ?? -1)) < 0.06) continue;
      sung.set(note, time);
      voices.play({ instrument: id, midi, velocity, time, seconds: 1.5 }, channels[id]);
    }
  }

  // The low shock, on the root of the chord.
  function shake(gain: number, time: number, out: AudioNode) {
    const speed = tuned(harmony.chordAt(time).bass, 38);
    shots.play({ effect: 'thump', gain, time, speed }, out);
  }

  function knock(gain: number, time: number, degree: number) {
    const { tones } = harmony.chordAt(time);
    shots.play({ effect: 'tick', gain, time, speed: tuned(tones[degree], 81) }, mixer.interface);
  }

  const vary = (speed: number) => speed * randomBetween(random, 0.96, 1.04);

  const cues: Record<SoundCue, (strength: number, time: number) => void> = {
    takeoff(strength, time) {
      shots.play({ effect: 'surge', gain: 1, time }, world);
      shake(0.4 + 0.3 * strength, time + 0.18, world);
      sing('kalimba', TAKEOFF, 62, time);
    },
    snap(strength, time) {
      const pan = randomBetween(random, -0.25, 0.25);
      const speed = vary(lerp(1.25, 0.88, strength));
      shots.play({ effect: 'spray', gain: lerp(0.2, 1.2, strength), time, speed, pan }, world);
      shake(0.55 * strength, time, world);
      if (strength > 0.45) sing('kalimba', [[Math.round(4 * strength), 0, 0.42]], 67, time);
    },
    launch(strength, time) {
      const speed = vary(lerp(0.9, 1.15, strength));
      shots.play({ effect: 'whoosh', gain: 0.45 + 0.35 * strength, time, speed }, notes.dry);
      shots.play({ effect: 'spray', gain: 0.3, time, speed: 1.3 }, notes.dry);
      sing('kalimba', LAUNCH, 67, time);
    },
    land(strength, time) {
      const speed = vary(lerp(1.2, 0.85, strength));
      shots.play({ effect: 'splash', gain: 0.45 + 0.65 * strength, time, speed }, world);
      shake(0.45 + 0.5 * strength, time, world);
      sing('kalimba', [[0, 0, 0.5 + 0.2 * strength]], 55, time);
    },
    trick(strength, time) {
      const figure = trickFigure(strength);
      sing('kalimba', figure, 64, time);
      if (strength > 0.4) sing('bell', figure.slice(-2), 76, time);
    },
    tubeEnter(_strength, time) {
      shots.play({ effect: 'inhale', gain: 0.85, time }, notes.dry);
      shake(0.8, time + 0.04, notes.dry);
    },
    tubeExit(strength, time) {
      shots.play({ effect: 'spit', gain: 0.75 + 0.35 * strength, time }, notes.dry);
      shake(0.6, time, notes.dry);
      sing('kalimba', RELEASE, 62, time);
      sing('bell', RELEASE, 74, time);
    },
    // Through the filters of the world: the water closes over it.
    wipeout(strength, time) {
      shots.play({ effect: 'splash', gain: 0.9, time, speed: 0.8 }, world);
      shots.play({ effect: 'crash', gain: 0.6 + 0.3 * strength, time: time + 0.05 }, world);
      shots.play({ effect: 'tumble', gain: 1.3, time: time + 0.12 }, world);
      shake(0.8, time, world);
      sing('kalimba', FALL, 57, time + 0.1);
    },
    photo(_strength, time) {
      shots.play({ effect: 'shutter', gain: 0.95, time }, mixer.interface);
      sing(
        'bell',
        [
          [2, 0, 0.65],
          [4, 1, 0.7],
        ],
        74,
        time + 0.14,
      );
    },
    goal(_strength, time) {
      sing('kalimba', GOAL, 62, time);
      sing('bell', GOAL.slice(-1), 74, harmony.snap(time + 0.4));
    },
    hover(_strength, time) {
      knock(0.17, time, 2);
    },
    select(_strength, time) {
      knock(0.3, time, 0);
      knock(0.24, time + 0.07, 2);
    },
  };

  return {
    play(cue, strength, now) {
      // Two calls on neighbouring frames are one event.
      if (now - (last.get(cue) ?? -1) < 0.06) return;
      last.set(cue, now);
      cues[cue](saturate(strength), now);
    },
  };
}
