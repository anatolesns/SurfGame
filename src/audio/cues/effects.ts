import { createRandom } from '@src/core/random';
import { fade, peak, scale } from '@src/audio/dsp/level';
import type { Steps } from '@src/audio/dsp/steps';
import { type Effect, EFFECT_RATE } from './effect';
import { shutter, thump, tick } from './foley';
import { crash, inhale, spit, splash, spray, surge, tumble, whoosh } from './splashes';

export const EFFECT_IDS = [
  'crash',
  'spray',
  'splash',
  'whoosh',
  'surge',
  'inhale',
  'spit',
  'tumble',
  'shutter',
  'tick',
  'thump',
] as const;

export type EffectId = (typeof EFFECT_IDS)[number];

const EFFECTS: Record<EffectId, Effect> = {
  crash,
  spray,
  splash,
  whoosh,
  surge,
  inhale,
  spit,
  tumble,
  shutter,
  tick,
  thump,
};

// Every take of an effect, at the same peak level.
export function* renderEffect(id: EffectId): Steps<Float32Array[][]> {
  const { takes, render } = EFFECTS[id];
  const seed = 100 * (EFFECT_IDS.indexOf(id) + 1);
  const result: Float32Array[][] = [];
  for (let take = 0; take < takes; take++) {
    const channels = yield* render(createRandom(seed + take));
    for (const channel of channels) fade(channel, 0.0005 * EFFECT_RATE, 0.15 * channel.length);
    const top = Math.max(...channels.map(peak));
    result.push(channels.map((channel) => scale(channel, 0.7 / top)));
  }
  return result;
}
