import type { AmbienceId } from '@src/world/ambience';
import { type EffectId, renderEffect } from '@src/audio/cues/effects';
import { hallImpulse, tubeImpulse } from '@src/audio/dsp/impulse';
import type { Steps } from '@src/audio/dsp/steps';
import { type InstrumentId, renderInstrument } from '@src/audio/instruments/band';
import { buildForm, type FormBar } from '@src/audio/music/form';
import { SCORES } from '@src/audio/music/pieces';
import { type LoopId, renderLoop } from '@src/audio/water/loops';

export type SoundRequest =
  | { kind: 'loop'; id: LoopId }
  | { kind: 'effect'; id: EffectId }
  | { kind: 'instrument'; id: InstrumentId }
  // The two echoes, at the sample rate of the audio device.
  | { kind: 'hall' | 'tube'; rate: number };

export type Request = SoundRequest | { kind: 'form'; id: AmbienceId };

// The part that was not asked for is empty.
export interface Answer {
  // Every take of a sound, each with one or two channels.
  takes: Float32Array[][];
  form: FormBar[];
}

function* renderSound(request: SoundRequest): Steps<Float32Array[][]> {
  switch (request.kind) {
    case 'loop':
      return [yield* renderLoop(request.id)];
    case 'effect':
      return yield* renderEffect(request.id);
    case 'instrument':
      return (yield* renderInstrument(request.id)).map((take) => [take]);
    case 'hall':
      return [yield* hallImpulse(request.rate)];
    case 'tube':
      return [yield* tubeImpulse(request.rate)];
  }
}

export function* answer(request: Request): Steps<Answer> {
  if (request.kind === 'form') return { takes: [], form: buildForm(SCORES[request.id]) };
  return { takes: yield* renderSound(request), form: [] };
}
