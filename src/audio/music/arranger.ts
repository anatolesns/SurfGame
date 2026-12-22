import { createRandom } from '@src/core/random';
import { clearFor, type FormBar } from './form';
import { writeBass } from './parts/bass';
import { writeDrums } from './parts/drums';
import { writeLead, writeSketch } from './parts/lead';
import { writePad } from './parts/pad';
import type { BarContext } from './parts/part';
import { writePicking } from './parts/picking';
import type { LayerId, Note, Score } from './score';

const ACCOMPANIMENT: [LayerId, (context: BarContext) => Note[]][] = [
  ['pad', writePad],
  ['picking', writePicking],
  ['bass', writeBass],
  ['percussion', writeDrums],
];

export interface Arranger {
  bar(index: number): FormBar;
  // The same arguments always give the same notes.
  write(index: number, ages: ReadonlyMap<LayerId, number>): Note[];
}

export function createArranger(score: Score, form: FormBar[], seed: number): Arranger {
  return {
    bar: (index) => form[index % form.length],
    write(index, ages) {
      const randomOf = (part: number) => createRandom(seed + 7919 * index + 104729 * part);
      const context = {
        score,
        bar: form[index % form.length],
        next: form[(index + 1) % form.length],
        cycle: Math.floor(index / form.length),
        ages,
        seed,
        random: randomOf(ACCOMPANIMENT.length),
      };
      const melody = ages.has('lead') ? writeLead(context) : writeSketch(context);
      const bar = clearFor(melody, context.bar);
      const parts = ACCOMPANIMENT.flatMap(([layer, write], part) =>
        ages.has(layer) ? write({ ...context, bar, random: randomOf(part) }) : [],
      );
      return [...parts, ...melody];
    },
  };
}
