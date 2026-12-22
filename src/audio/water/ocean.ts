import { clamp, lerp } from '@src/core/math';
import { type Random, randomBetween } from '@src/core/random';
import type { WaterLoops } from '@src/audio/assets';
import type { Shots } from '@src/audio/cues/shots';
import { createControl, createFilter } from '@src/audio/params';
import type { AudioFrame } from '@src/audio/types';
import type { LoopId } from './loops';
import { oceanLevels, swell } from './levels';

export interface Ocean {
  update(state: AudioFrame, now: number): void;
}

// Plays a loop for ever from a random place.
export function startLoop(
  context: BaseAudioContext,
  loops: WaterLoops,
  id: LoopId,
  speed: number,
  random: Random,
): AudioBufferSourceNode {
  const buffer = loops.get(id) ?? null;
  const source = new AudioBufferSourceNode(context, { buffer, loop: true, playbackRate: speed });
  source.start(0, random() * (buffer?.duration ?? 0));
  return source;
}

export function createOcean(
  context: BaseAudioContext,
  loops: WaterLoops,
  shots: Shots,
  out: AudioNode,
  random: Random,
): Ocean {
  const gain = (value = 0) => new GainNode(context, { gain: value });
  // Both sides summed into one, to be placed precisely.
  const point = (level: number) =>
    new GainNode(context, { gain: level, channelCount: 1, channelCountMode: 'explicit' });
  const lowpass = (frequency: number) => createFilter(context, 'lowpass', frequency, 0.5);

  // Two copies at different speeds, one swelling while the other ebbs: the loop is never heard.
  // The first comes from the lip itself, the other from the whole wave around it.
  const lip = startLoop(context, loops, 'roar', 1, random);
  const body = startLoop(context, loops, 'roar', 0.88, random);
  const tides = [point(0), gain()];
  const roar = gain();
  const wide = gain();
  const tone = lowpass(420);
  const wideTone = lowpass(420);
  const place = new StereoPannerNode(context);
  place.pan.automationRate = 'k-rate';
  lip.connect(tides[0]).connect(tone).connect(roar).connect(place).connect(out);
  body.connect(tides[1]).connect(wideTone).connect(wide).connect(out);

  const fizz = point(0);
  startLoop(context, loops, 'fizz', 1, random).connect(fizz).connect(place);

  const rumble = gain();
  startLoop(context, loops, 'rumble', 1, random).connect(rumble).connect(out);

  const wrap = gain();
  startLoop(context, loops, 'roar', 0.74, random).connect(lowpass(900)).connect(wrap).connect(out);

  const distance = gain();
  startLoop(context, loops, 'roar', 0.62, random)
    .connect(lowpass(480))
    .connect(distance)
    .connect(out);

  const controls = {
    roar: [roar, wide].map((node) => createControl(node.gain)),
    fizz: createControl(fizz.gain),
    rumble: createControl(rumble.gain),
    wrap: createControl(wrap.gain),
    distance: createControl(distance.gain),
    tone: [tone, wideTone].map((node) => createControl(node.frequency)),
    pan: createControl(place.pan),
    tides: tides.map((tide) => createControl(tide.gain)),
  };
  const phase = randomBetween(random, 0, 1000);
  let nextCrash = randomBetween(random, 0.5, 3);

  return {
    update(state, now) {
      const time = now + phase;
      const levels = oceanLevels(state, swell(time));
      const tide = 0.5 + 0.45 * Math.sin(time / 2.9 + Math.sin(time / 7.3));
      // The sum of both sides loses 3 dB.
      controls.tides[0].set(Math.sqrt(2.6 * tide), now, 0.2);
      controls.tides[1].set(Math.sqrt(0.7 * (1 - tide)), now, 0.2);
      for (const control of controls.roar) control.set(levels.roar, now, 0.03);
      controls.fizz.set(levels.fizz, now, 0.03);
      controls.rumble.set(levels.rumble, now, 0.05);
      controls.wrap.set(levels.wrap, now, 0.05);
      controls.distance.set(levels.distance, now, 0.05);
      for (const control of controls.tone) control.set(levels.tone, now, 0.03);
      controls.pan.set(levels.pan, now, 0.04);
      if (now < nextCrash) return;
      // A section of the wave throws over, near the lip and heard through the same distance. Never
      // into the path of the lip: a stereo sound there would change how its panner works.
      const speed = randomBetween(random, 0.72, 1.05);
      const pan = clamp(levels.pan + randomBetween(random, -0.35, 0.35), -1, 1);
      shots.play(
        { effect: 'crash', gain: randomBetween(random, 0.5, 1.2), time: now, speed, pan },
        wideTone,
      );
      nextCrash = now + randomBetween(random, 1.4, lerp(7, 4, state.curl));
    },
  };
}
