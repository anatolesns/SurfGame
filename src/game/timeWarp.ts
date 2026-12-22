import { damp } from '@src/core/math';

export interface TimeWarp {
  // Multiplier applied to the time of the game, 1 = normal speed.
  readonly scale: number;
  // Slows time down to `scale` for `seconds` of real time.
  slow(scale: number, seconds: number): void;
  update(dt: number): void;
  reset(): void;
}

export function createTimeWarp(): TimeWarp {
  let current = 1;
  let wanted = 1;
  let remaining = 0;
  return {
    get scale() {
      return current;
    },
    slow(scale, seconds) {
      wanted = scale;
      remaining = seconds;
    },
    update(dt) {
      remaining -= dt;
      const holding = remaining > 0;
      current = damp(current, holding ? wanted : 1, holding ? 16 : 5, dt);
    },
    reset() {
      current = 1;
      remaining = 0;
    },
  };
}
