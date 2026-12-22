import type { Random } from '@src/core/random';
import type { FormBar } from '@src/audio/music/form';
import type { LayerId, Score } from '@src/audio/music/score';

// Everything a part needs to write one bar.
export interface BarContext {
  score: Score;
  bar: FormBar;
  next: FormBar;
  // Number of times the form was already played.
  cycle: number;
  // Bars since a layer came in, undefined while it is silent.
  ages: ReadonlyMap<LayerId, number>;
  seed: number;
  // Belongs to this part in this bar: what others play never changes it.
  random: Random;
}

export function pick<T>(list: readonly T[], random: Random): T {
  return list[Math.floor(random() * list.length)];
}
