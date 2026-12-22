import type { AmbienceId } from '@src/world/ambience';
import { CUE_INSTRUMENTS } from './cues/cues';
import { EFFECT_RATE } from './cues/effect';
import { EFFECT_IDS, type EffectId } from './cues/effects';
import { createLibrary, type Library } from './library';
import type { FormBar } from './music/form';
import { SCORES } from './music/pieces';
import { lazyBuffer, toBuffer } from './studio/buffer';
import { createStudio } from './studio/studio';
import { LOOP_IDS, type LoopId, LOOPS } from './water/loops';

// Takes of the short sounds, and the endless ones.
export type Effects = ReadonlyMap<EffectId, (() => AudioBuffer)[]>;
export type WaterLoops = ReadonlyMap<LoopId, AudioBuffer>;

export interface Pieces {
  // Makes the instruments of a piece and writes out its harmony.
  load(id: AmbienceId): Promise<FormBar[]>;
  // Frees the instruments of all the others.
  keep(id: AmbienceId): void;
}

export interface Assets {
  loops: WaterLoops;
  hall: ConvolverNode;
  tube: ConvolverNode;
  // These two fill up little by little. What is not there yet is not heard.
  effects: Effects;
  library: Library;
  pieces: Pieces;
}

export interface Loader {
  pieces: Pieces;
  // Everything the graph cannot do without.
  prepare(context: BaseAudioContext): Promise<Assets>;
}

const instrumentsOf = (id: AmbienceId) => [...SCORES[id].mix.keys()];

// Starts making the sounds at once: no audio device is needed.
export function createLoader(): Loader {
  const studio = createStudio();
  const library = createLibrary(studio);
  const loops = new Map<LoopId, AudioBuffer>();
  const effects = new Map<EffectId, (() => AudioBuffer)[]>();
  const forms = new Map<AmbienceId, Promise<FormBar[]>>();

  const water = LOOP_IDS.map(async (id) => {
    const [channels] = await studio.render({ kind: 'loop', id });
    loops.set(id, toBuffer(channels, LOOPS[id].rate));
  });
  for (const id of EFFECT_IDS) {
    void studio.render({ kind: 'effect', id }).then((takes) => {
      effects.set(
        id,
        takes.map((take) => lazyBuffer(take, EFFECT_RATE)),
      );
    });
  }
  void library.load(CUE_INSTRUMENTS);

  const pieces: Pieces = {
    async load(id) {
      const form = forms.get(id) ?? studio.form(id);
      forms.set(id, form);
      await library.load(instrumentsOf(id));
      return form;
    },
    keep: (id) => library.keep([...CUE_INSTRUMENTS, ...instrumentsOf(id)]),
  };

  // An echo has to be made at the sample rate of the audio device.
  async function echo(context: BaseAudioContext, kind: 'hall' | 'tube') {
    const rate = context.sampleRate;
    const [channels] = await studio.render({ kind, rate }, true);
    return new ConvolverNode(context, { buffer: toBuffer(channels, rate) });
  }

  return {
    pieces,
    async prepare(context) {
      const [hall, tube] = await Promise.all([
        echo(context, 'hall'),
        echo(context, 'tube'),
        ...water,
      ]);
      return { loops, hall, tube, effects, library, pieces };
    },
  };
}
