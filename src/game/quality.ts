import { clamp } from '@src/core/math';

export interface Quality {
  // Share of the full resolution to render at.
  readonly scale: number;
  // Feeds the duration of a frame, in ms. Returns true when the scale changed.
  watch(frame: number): boolean;
}

const LOWEST = 0.5;
const SIXTY = 1000 / 60;

const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

// Lowers the resolution when frames come late, as long as it helps, and raises it back in calm
// water.
export function createQuality(initial = 0.85): Quality {
  let scale = initial;
  let frames: number[] = [];
  let elapsed = 0;
  // Loading goes on for a moment behind the first frames.
  let warmup = 2000;
  // What the display itself allows, in ms: a phone may slow down to spare its battery.
  let pace = SIXTY;
  // Where the current descent began.
  let before: { scale: number; average: number } | undefined;
  let strained = 0;
  let calm = 0;
  // Calm spells needed for a raise. Doubles whenever a raise proves too much.
  let patience = 3;
  // The resolution that held before the last raise.
  let safe: number | undefined;

  function lower(ratio: number, average: number): void {
    before ??= { scale, average };
    strained = calm = 0;
    if (safe !== undefined) {
      patience *= 2;
      scale = safe;
      safe = undefined;
    } else if (scale > LOWEST) scale = Math.max(LOWEST, scale * ratio);
    else if (average - SIXTY > 0.7 * (before.average - SIXTY)) {
      // All this for nothing: the graphics card is not to blame.
      scale = before.scale;
      pace = average;
      before = undefined;
    }
  }

  function judge(): void {
    frames.sort((a, b) => a - b);
    const average = mean(frames);
    // Hitches come from elsewhere: they only count when they are many.
    const steady = mean(frames.slice(0, Math.floor(frames.length * 0.9)));
    if (steady > pace * 1.1) {
      lower(clamp(pace / steady, 0.72, 0.94), average);
      return;
    }
    // A card that is barely too slow skips one image now and then, but does so all the time.
    if (mean(frames.filter((frame) => frame < pace * 2.5)) > pace * 1.03) {
      if (++strained >= 3) lower(0.94, average);
      return;
    }
    strained = 0;
    before = undefined;
    pace = clamp(average, SIXTY, pace);
    if (scale === 1 || ++calm < patience) return;
    safe = scale;
    scale = Math.min(1, scale + 0.08);
    calm = 0;
  }

  return {
    get scale() {
      return scale;
    },
    watch(frame) {
      // A hidden tab says nothing about the graphics card.
      if (frame > 500) return false;
      warmup -= frame;
      if (warmup > 0) return false;
      frames.push(frame);
      elapsed += frame;
      if (frames.length < 45 && (elapsed < 1500 || frames.length < 10)) return false;
      const previous = scale;
      judge();
      frames = [];
      elapsed = 0;
      return scale !== previous;
    },
  };
}
