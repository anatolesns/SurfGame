import { type Random, randomBetween } from '@src/core/random';
import { INSTRUMENTS, type InstrumentId } from '@src/audio/instruments/band';
import type { Library } from '@src/audio/library';

export interface Play {
  instrument: InstrumentId;
  midi: number;
  // [0, 1]
  velocity: number;
  time: number;
  seconds: number;
  // Semitones between where the note starts and where it settles.
  slide?: number;
}

export interface Voices {
  // Starts the note once per input: held sounds then differ from side to side.
  play(play: Play, inputs: readonly AudioNode[]): void;
  stop(): void;
}

export function createVoices(context: BaseAudioContext, library: Library, random: Random): Voices {
  const sources = new Set<AudioBufferSourceNode>();

  // The finger settles on the string, then starts to rock.
  function addVibrato(target: AudioParam, cents: number, time: number, end: number): AudioNode[] {
    const rock = new OscillatorNode(context, { frequency: randomBetween(random, 4.4, 5.3) });
    const depth = new GainNode(context, { gain: 0 });
    depth.gain.setTargetAtTime(cents, time + 0.45, 0.3);
    rock.connect(depth).connect(target);
    rock.start(time);
    rock.stop(end);
    return [rock, depth];
  }

  function start(play: Play, input: AudioNode) {
    const { instrument, midi, velocity, time, seconds, slide = 0 } = play;
    const take = library.find(instrument, midi, velocity);
    if (!take) return;
    const { attack, release, vibrato } = INSTRUMENTS[instrument];
    const buffer = take.buffer();
    const cents = randomBetween(random, -2.5, 2.5);
    const speed = release === undefined ? 1 : 2 ** ((midi - take.midi + cents / 100) / 12);
    const source = new AudioBufferSourceNode(context, {
      buffer,
      loop: attack !== undefined,
      playbackRate: speed * 2 ** (slide / 12),
    });
    if (slide) {
      source.playbackRate.setValueAtTime(speed * 2 ** (slide / 12), time + 0.03);
      source.playbackRate.exponentialRampToValueAtTime(speed, time + 0.12);
    }
    const peak = velocity ** 1.5;
    const envelope = new GainNode(context, { gain: attack === undefined ? peak : 0 });
    if (attack !== undefined) envelope.gain.setTargetAtTime(peak, time, attack / 3);
    source.connect(envelope).connect(input);
    source.start(time, attack === undefined ? 0 : random() * buffer.duration);
    const nodes: AudioNode[] = [source, envelope];
    if (release !== undefined) {
      // By then it is 60 dB lower.
      const end = time + seconds + release * 1.75;
      envelope.gain.setTargetAtTime(0, time + seconds, release / 4);
      source.stop(end);
      if (vibrato && seconds > 0.9) nodes.push(...addVibrato(source.detune, vibrato, time, end));
    }
    sources.add(source);
    source.onended = () => {
      for (const node of nodes) node.disconnect();
      sources.delete(source);
    };
  }

  return {
    play: (play, inputs) => inputs.forEach((input) => start(play, input)),
    stop: () => sources.forEach((source) => source.stop()),
  };
}
