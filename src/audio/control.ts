import { clamp, damp } from '@src/core/math';
import type { AudioFrame } from './types';

// How fast each value follows the game, per second: [rising, falling]. The rail must be immediate.
const RATES: Record<keyof AudioFrame, [number, number]> = {
  speed: [7, 4],
  curl: [5, 3],
  tube: [4.5, 9],
  carve: [500, 45],
  airborne: [28, 40],
  flow: [6, 2],
  underwater: [16, 5],
  pan: [8, 8],
};

export const CALM: AudioFrame = {
  speed: 0,
  curl: 0,
  tube: 0,
  carve: 0,
  airborne: 0,
  flow: 0,
  underwater: 0,
  pan: 0,
};

export interface Smoother {
  readonly state: AudioFrame;
  update(frame: AudioFrame, dt: number): void;
  // Opens the barrel at once, whatever the game still says, until it agrees.
  leaveTube(): void;
}

export function createSmoother(): Smoother {
  const state = { ...CALM };
  let left = false;

  function follow(key: keyof AudioFrame, value: number, dt: number) {
    const target = Number.isFinite(value) ? clamp(value, key === 'pan' ? -1 : 0, 1) : 0;
    const [rising, falling] = RATES[key];
    state[key] = damp(state[key], target, target > state[key] ? rising : falling, dt);
  }

  return {
    state,
    update(frame, dt) {
      if (frame.tube < 0.15) left = false;
      follow('speed', frame.speed, dt);
      follow('curl', frame.curl, dt);
      follow('tube', left ? 0 : frame.tube, dt);
      follow('carve', frame.carve, dt);
      follow('airborne', frame.airborne, dt);
      follow('flow', frame.flow, dt);
      follow('underwater', frame.underwater, dt);
      follow('pan', frame.pan, dt);
    },
    leaveTube() {
      left = true;
      state.tube = 0;
    },
  };
}
