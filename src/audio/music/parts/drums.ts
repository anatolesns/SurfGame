import { DRUMS } from '@src/audio/instruments/band';
import type { Groove, Note } from '@src/audio/music/score';
import { type BarContext, pick } from './part';

function chooseGroove({ score, bar, ages, random }: BarContext): Groove {
  const { light, full, fills } = score.drums;
  // The drummer comes in on tiptoe.
  if (!ages.get('percussion')) return pick(light, random);
  if (bar.position === 7 || (bar.position === 3 && random() < 0.35)) return pick(fills, random);
  return pick(full, random);
}

export function writeDrums(context: BarContext): Note[] {
  const { random } = context;
  const groove = chooseGroove(context);
  const notes: Note[] = [];
  for (const instrument of DRUMS) {
    const pattern = groove[instrument] ?? '';
    const step = 4 / pattern.length;
    for (const [i, symbol] of [...pattern].entries()) {
      if (symbol === '.') continue;
      notes.push({
        layer: 'percussion',
        instrument,
        beat: i * step,
        length: step,
        midi: Math.floor(random() * 3),
        velocity: (Number(symbol) / 9) * (0.9 + 0.2 * random()),
        slide: 0,
      });
    }
  }
  return notes;
}
