import { clamp, modulo, smoothstep } from '@src/core/math';

export interface BirdPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  bank: number;
  // Wing angles above the horizon and sweep of the hand, in radians.
  arm: number;
  hand: number;
  sweep: number;
}

export type Species = 'frigatebird' | 'tern';

interface Wings {
  // Gliding posture.
  arm: number;
  hand: number;
  sweep: number;
  // Reach of a full beat.
  armBeat: number;
  handBeat: number;
}

const WINGS: Record<Species, Wings> = {
  frigatebird: { arm: 0.3, hand: -0.17, sweep: 0.1, armBeat: 0.42, handBeat: 0.5 },
  tern: { arm: 0.2, hand: -0.1, sweep: 0.12, armBeat: 0.66, handBeat: 0.8 },
};

// `phase` in radians, `effort` from 0 (gliding) to 1 (full strokes). The hand trails the arm and
// folds back on the way up.
export function beatWings(species: Species, phase: number, effort: number, out: BirdPose): void {
  const wings = WINGS[species];
  out.arm = wings.arm + wings.armBeat * effort * Math.sin(phase);
  out.hand = wings.hand + wings.handBeat * effort * Math.sin(phase - 0.95);
  out.sweep = wings.sweep + 0.5 * effort * Math.max(0, Math.cos(phase - 0.3));
}

// Faces the way it moves on screen. The sky has no parallax: only the motion seen by the camera
// counts, not the ground covered.
export function orient(vx: number, vy: number, vz: number, bank: number, out: BirdPose): void {
  out.yaw = -Math.atan2(vz, vx);
  out.pitch = Math.atan2(vy, Math.hypot(vx, vz)) * 0.8;
  out.bank = clamp(bank, -0.85, 0.85);
}

export interface Glider {
  species: Species;
  center: readonly [number, number, number];
  // Half axes of the loop along X and Z.
  loop: readonly [number, number];
  // How high it rises and sinks.
  climb: number;
  // Seconds per loop, negative to turn left.
  lap: number;
  phase: number;
  // A burst of `beats` wing beats every `rest` seconds.
  rest: number;
  beats: number;
  frequency: number;
}

// Always some birds around, never a crowd. The first one glides next to the wave.
export const GLIDERS: readonly Glider[] = [
  {
    species: 'frigatebird',
    center: [32, 9.4, -4],
    loop: [8.5, 9.5],
    climb: 1.3,
    lap: 17,
    phase: 3.5,
    rest: 11,
    beats: 3,
    frequency: 1.25,
  },
  {
    species: 'frigatebird',
    center: [50, 19, 16],
    loop: [10, 13],
    climb: 2.2,
    lap: -19,
    phase: 0.6,
    rest: 14,
    beats: 2,
    frequency: 1.15,
  },
  {
    species: 'frigatebird',
    center: [62, 21, -14],
    loop: [11, 13],
    climb: 2.6,
    lap: 22,
    phase: 5.2,
    rest: 17,
    beats: 3,
    frequency: 1.2,
  },
  {
    species: 'tern',
    center: [38, 7.8, -13],
    loop: [5, 6.5],
    climb: 1.4,
    lap: -9.5,
    phase: 1.1,
    rest: 3.4,
    beats: 6,
    frequency: 2.9,
  },
  {
    species: 'tern',
    center: [39.5, 9, -11.5],
    loop: [5.5, 7],
    climb: 1.6,
    lap: -9.5,
    phase: 1.62,
    rest: 3.9,
    beats: 8,
    frequency: 3.1,
  },
  {
    species: 'tern',
    center: [47, 14.5, 3],
    loop: [7, 9],
    climb: 2,
    lap: 11,
    phase: 3.6,
    rest: 4.3,
    beats: 8,
    frequency: 2.8,
  },
];

// Lazy loops around a center that wanders: smooth, and never the same twice.
export function glide(glider: Glider, time: number, out: BirdPose): void {
  const { center, loop, climb, phase, rest, beats, frequency } = glider;
  const turn = (Math.PI * 2) / glider.lap;
  const angle = phase + turn * time;
  const drift = 0.11 * time + phase * 3;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  out.x = center[0] + loop[0] * c + 2.5 * Math.sin(drift);
  out.y = center[1] + climb * Math.sin(angle * 0.7 + phase);
  out.z = center[2] + loop[1] * s + 4 * Math.sin(drift * 0.77);
  orient(
    -turn * loop[0] * s + 0.275 * Math.cos(drift),
    turn * 0.7 * climb * Math.cos(angle * 0.7 + phase),
    turn * loop[1] * c + 0.3388 * Math.cos(drift * 0.77),
    // Bank held along the loop, and what the tight ends add to it.
    Math.sign(turn) * (0.4 + 0.16 * s * s),
    out,
  );

  const burst = beats / frequency;
  const since = modulo(time + phase * 7, rest);
  const effort = smoothstep(0, 0.35, since) * smoothstep(burst, burst - 0.45, since);
  beatWings(glider.species, since * frequency * Math.PI * 2, effort, out);
}
