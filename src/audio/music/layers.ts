import type { LayerId } from './score';

// Flow above which each layer joins.
const ENTRANCES: [LayerId, number][] = [
  ['bass', 0.18],
  ['percussion', 0.4],
  ['lead', 0.64],
];

export interface Layers {
  // Bars since each playing layer came in.
  readonly ages: ReadonlyMap<LayerId, number>;
  // To call once per bar line. Melodies are cut in groups of two bars.
  nextBar(flow: number, bar: number): void;
}

export function createLayers(): Layers {
  const ages = new Map<LayerId, number>([
    ['pad', 0],
    ['picking', 0],
  ]);
  return {
    ages,
    nextBar(flow, bar) {
      for (const [layer, age] of ages) ages.set(layer, age + 1);
      for (const [layer, threshold] of ENTRANCES) {
        if (layer === 'lead' && bar % 2 === 1) continue;
        if (ages.has(layer)) {
          // It leaves a little lower, so that it never flickers.
          if (flow < threshold - 0.12) ages.delete(layer);
        } else if (flow >= threshold) {
          // One newcomer per bar: the band builds up instead of starting all at once.
          ages.set(layer, 0);
          return;
        }
      }
    },
  };
}
