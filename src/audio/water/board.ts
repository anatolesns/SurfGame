import type { Random } from '@src/core/random';
import type { WaterLoops } from '@src/audio/assets';
import { createControl, createFilter } from '@src/audio/params';
import type { AudioFrame } from '@src/audio/types';
import { boardLevels } from './levels';
import { startLoop } from './ocean';

export interface Board {
  update(state: AudioFrame, now: number): void;
}

// What the surfer hears of the ride itself: water along the hull, wind, and the rail in turns.
export function createBoard(
  context: BaseAudioContext,
  loops: WaterLoops,
  out: AudioNode,
  random: Random,
): Board {
  const gain = () => new GainNode(context, { gain: 0 });

  const hull = gain();
  const hullTone = createFilter(context, 'lowpass', 900, 0.5);
  const hullLoop = startLoop(context, loops, 'hull', 0.72, random);
  hullLoop.connect(hullTone).connect(hull).connect(out);

  const wind = gain();
  const windTone = createFilter(context, 'bandpass', 320, 0.8);
  startLoop(context, loops, 'wind', 1, random).connect(windTone).connect(wind).connect(out);

  const tear = gain();
  const tearTone = createFilter(context, 'peaking', 2600, 1.2);
  tearTone.gain.value = 7;
  startLoop(context, loops, 'tear', 1, random).connect(tearTone).connect(tear).connect(out);

  const gouge = gain();
  startLoop(context, loops, 'hull', 0.6, random)
    .connect(createFilter(context, 'bandpass', 420, 0.7))
    .connect(gouge)
    .connect(out);

  const controls = {
    hull: createControl(hull.gain),
    hullTone: createControl(hullTone.frequency),
    hullRate: createControl(hullLoop.playbackRate),
    wind: createControl(wind.gain),
    windTone: createControl(windTone.frequency),
    tear: createControl(tear.gain),
    tearTone: createControl(tearTone.frequency),
    gouge: createControl(gouge.gain),
  };

  return {
    update(state, now) {
      const levels = boardLevels(state);
      controls.hull.set(levels.hull, now, 0.02);
      controls.hullTone.set(levels.hullTone, now, 0.03);
      controls.hullRate.set(levels.hullRate, now, 0.05);
      controls.wind.set(levels.wind, now, 0.05);
      controls.windTone.set(levels.windTone, now, 0.05);
      // The rail answers within one frame.
      controls.tear.set(levels.tear, now, 0.006);
      controls.tearTone.set(levels.tearTone, now, 0.02);
      controls.gouge.set(levels.gouge, now, 0.012);
    },
  };
}
