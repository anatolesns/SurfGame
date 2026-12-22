import { INSTRUMENTS, type InstrumentId } from './instruments/band';
import { lazyBuffer } from './studio/buffer';
import type { Studio } from './studio/studio';

interface Take {
  midi: number;
  dynamic: number;
  buffer(): AudioBuffer;
}

export interface Library {
  load(instruments: InstrumentId[]): Promise<void>;
  // The rendered note nearest to a pitch and a strength, or undefined until it is loaded.
  find(instrument: InstrumentId, midi: number, velocity: number): Take | undefined;
  // Frees every instrument that is not in the list.
  keep(instruments: InstrumentId[]): void;
}

export function createLibrary(studio: Studio): Library {
  const takes = new Map<InstrumentId, Take[]>();
  const loading = new Map<InstrumentId, Promise<void>>();

  async function make(id: InstrumentId): Promise<void> {
    const { notes, dynamics, rate } = INSTRUMENTS[id];
    const sounds = await studio.render({ kind: 'instrument', id });
    // It may have been freed in the meantime.
    if (!loading.has(id)) return;
    const labels = notes.flatMap((midi) => dynamics.map((dynamic) => ({ midi, dynamic })));
    takes.set(
      id,
      labels.map((label, i) => ({ ...label, buffer: lazyBuffer(sounds[i], rate) })),
    );
  }

  return {
    async load(instruments) {
      for (const id of instruments) if (!loading.has(id)) loading.set(id, make(id));
      await Promise.all(instruments.map((id) => loading.get(id)));
    },
    find(id, midi, velocity) {
      const distance = (take: Take) =>
        Math.abs(take.midi - midi) + Math.abs(take.dynamic - velocity) * 0.5;
      const list = takes.get(id);
      return list?.reduce((best, take) => (distance(take) < distance(best) ? take : best));
    },
    keep(instruments) {
      for (const id of [...loading.keys()]) {
        if (instruments.includes(id)) continue;
        loading.delete(id);
        takes.delete(id);
      }
    },
  };
}
