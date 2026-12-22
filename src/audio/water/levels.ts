import { lerp } from '@src/core/math';
import { decibels } from '@src/audio/params';
import type { AudioFrame } from '@src/audio/types';

// Geometric interpolation, for cutoff frequencies.
export function sweep(from: number, to: number, k: number): number {
  return from * (to / from) ** k;
}

// Slow breathing of the sea in dB. The periods never meet again, so it does not loop.
export function swell(time: number): number {
  return (
    2.2 * Math.sin((2 * Math.PI * time) / 11.3 + 0.4) +
    1.6 * Math.sin((2 * Math.PI * time) / 6.7 + 2.1) +
    1.1 * Math.sin((2 * Math.PI * time) / 3.9 + 4)
  );
}

export interface OceanLevels {
  // Gains.
  roar: number;
  fizz: number;
  rumble: number;
  // The same roar all around the head, inside the barrel.
  wrap: number;
  // Surf far away on the reef, always there.
  distance: number;
  // Cutoff of the breaking wave, in Hz: the air eats the high notes of what is far.
  tone: number;
  // [-1, 1]
  pan: number;
}

export function oceanLevels(state: AudioFrame, breath: number): OceanLevels {
  const { curl, tube, airborne, pan } = state;
  const near = curl ** 0.7;
  // In the air the sea falls away.
  const fall = -17 * airborne;
  return {
    roar: decibels(lerp(-23, -3.5, near) + breath * (1 - 0.6 * curl) + fall - 11 * tube),
    fizz: decibels(lerp(-42, -12, near) + 0.7 * breath + 1.4 * fall),
    rumble: decibels(lerp(-28, -10, near) + 0.5 * breath + fall - 3 * tube),
    wrap: tube * decibels(-7 + 1.3 * breath),
    distance: decibels(-14 + breath + 0.6 * fall),
    tone: sweep(420, 7500, near) * sweep(1, 0.18, airborne) * 2 ** (breath / 6),
    // Stretched, because the wave is rarely far on one side.
    pan: Math.sign(pan) * Math.abs(pan) ** 0.6 * (1 - 0.8 * tube),
  };
}

export interface BoardLevels {
  hull: number;
  // Speed of the hull loop: faster water is higher and busier.
  hullRate: number;
  hullTone: number;
  wind: number;
  windTone: number;
  tear: number;
  tearTone: number;
  // Low part of a turn: the mass of water being pushed.
  gouge: number;
}

export function boardLevels({ speed, carve, airborne, tube }: AudioFrame): BoardLevels {
  const wet = 1 - airborne;
  const grip = carve ** 1.15 * (0.4 + 0.6 * speed) * wet;
  return {
    hull: 0.36 * speed ** 1.4 * wet,
    hullRate: lerp(0.72, 1.4, speed),
    hullTone: sweep(900, 9000, speed),
    wind: 0.2 * speed ** 2 * (1 - 0.6 * tube) + airborne * lerp(0.22, 0.5, speed),
    windTone: sweep(320, 950, speed) * lerp(1, 1.35, airborne),
    tear: 0.68 * grip,
    tearTone: sweep(2600, 6500, carve),
    gouge: 0.45 * grip,
  };
}
