import type { Random } from '@src/core/random';
import type { Effects } from '@src/audio/assets';
import type { EffectId } from './effects';

export interface Shot {
  effect: EffectId;
  gain: number;
  time: number;
  // Playback speed, and so its pitch.
  speed?: number;
  pan?: number;
}

export interface Shots {
  play(shot: Shot, out: AudioNode): void;
}

export function createShots(context: BaseAudioContext, effects: Effects, random: Random): Shots {
  let playing = 0;
  return {
    play({ effect, gain, time, speed = 1, pan = 0 }, out) {
      const takes = effects.get(effect);
      // Past 24 at once, a new sound would not be heard anyway.
      if (!takes || playing >= 24 || gain < 0.001) return;
      const source = new AudioBufferSourceNode(context, {
        buffer: takes[Math.floor(random() * takes.length)](),
        playbackRate: speed,
      });
      const level = new GainNode(context, { gain });
      const place = new StereoPannerNode(context, { pan });
      source.connect(level).connect(place).connect(out);
      source.start(time);
      playing++;
      source.onended = () => {
        playing--;
        for (const node of [source, level, place]) node.disconnect();
      };
    },
  };
}
