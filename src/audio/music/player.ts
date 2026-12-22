import { createRandom } from '@src/core/random';
import { INSTRUMENTS, type InstrumentId } from '@src/audio/instruments/band';
import type { Library } from '@src/audio/library';
import { type Channel, createChannel, type MusicOutputs } from './channel';
import type { FormBar } from './form';
import type { Score } from './score';
import { createSequencer, type Sequencer } from './sequencer';
import { createVoices } from './voice';

// What the effects need to be in tune and in time.
export interface Harmony {
  chordAt: Sequencer['chordAt'];
  // First instant after `time` on a grid of `beats`, by default the one of the effects.
  snap(time: number, beats?: number): number;
}

export interface Player extends Harmony {
  // Schedules the notes that start before `now` plus the lookahead.
  update(now: number, flow: number): void;
  // Fades out and stops writing new notes. Then close() frees everything.
  leave(now: number, seconds: number): void;
  close(): void;
}

export function createPlayer(
  context: BaseAudioContext,
  library: Library,
  score: Score,
  form: FormBar[],
  seed: number,
  start: number,
  fadeIn: number,
  out: MusicOutputs,
): Player {
  const sequencer = createSequencer(score, form, seed, start);
  const voices = createVoices(context, library, createRandom(seed));
  const outputs = {
    dry: new GainNode(context, { gain: 0 }),
    hall: new GainNode(context, { gain: 0 }),
  };
  outputs.dry.connect(out.dry);
  outputs.hall.connect(out.hall);
  for (const { gain } of [outputs.dry, outputs.hall]) {
    gain.setTargetAtTime(1, start, fadeIn / 3);
  }
  const channels = new Map<InstrumentId, Channel>();
  let leaving = false;

  function channelOf(id: InstrumentId): Channel | undefined {
    const settings = score.mix.get(id);
    let channel = channels.get(id);
    if (!channel && settings) {
      const wide = INSTRUMENTS[id].attack !== undefined;
      channel = createChannel(context, settings, wide, 60 / score.tempo, outputs);
      channels.set(id, channel);
    }
    return channel;
  }

  return {
    chordAt: sequencer.chordAt,
    snap: (time, beats = score.pulse) => sequencer.snap(time, beats),
    update(now, flow) {
      if (leaving) return;
      // Half a second is always scheduled ahead: the longest frame that nobody hears.
      for (const note of sequencer.advance(now, now + 0.5, flow)) {
        const inputs = channelOf(note.instrument)?.inputs ?? [];
        voices.play({ ...note, time: Math.max(now, note.time) }, inputs);
      }
    },
    leave(now, seconds) {
      leaving = true;
      for (const { gain } of [outputs.dry, outputs.hall]) {
        gain.setTargetAtTime(0, now, seconds / 4);
      }
    },
    close() {
      voices.stop();
      for (const channel of channels.values()) channel.close();
      outputs.dry.disconnect();
      outputs.hall.disconnect();
    },
  };
}
