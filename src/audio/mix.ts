import { clamp } from '@src/core/math';
import { decibels } from './params';
import type { AudioFrame } from './types';
import { sweep } from './water/levels';

export interface MixLevels {
  // Gains.
  music: number;
  tubeSend: number;
  direct: number;
  bubbles: number;
  // Cutoffs in Hz. The floor is a high-pass that lifts the music off the ground.
  musicTone: number;
  musicFloor: number;
  worldTone: number;
}

const OPEN = 20000;

export function mixLevels(state: AudioFrame, pause: number): MixLevels {
  const { speed, curl, tube, airborne, underwater } = state;
  const action = clamp(0.6 * curl + 0.4 * speed, 0, 1);
  return {
    music: decibels(-5.5 * action - 1.5 * tube - 3 * underwater - 6 * pause),
    tubeSend: 0.75 * tube * (1 - 0.7 * underwater),
    direct: 1 - 0.35 * tube,
    bubbles: 0.42 * underwater,
    musicTone: sweep(sweep(sweep(OPEN, 1100, tube), 420, underwater), 800, pause),
    musicFloor: sweep(20, 330, airborne * (1 - tube)),
    worldTone: sweep(sweep(OPEN, 1700, tube), 340, underwater),
  };
}
