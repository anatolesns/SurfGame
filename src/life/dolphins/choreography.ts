import { clamp, lerp, smoothstep } from '@src/core/math';
import { createRandom, randomBetween } from '@src/core/random';

// One trip through the air, in the frame of the wave.
export interface Leap {
  // Seconds after the start of the show, when the middle of the body leaves the water.
  start: number;
  duration: number;
  height: number;
  // Exit point.
  x: number;
  z: number;
  // Speed relative to the wave while in the air, forward and toward the open sea.
  advance: number;
  across: number;
  yaw: number;
  // Roll at the top of the arc.
  roll: number;
}

export interface LeapPose {
  x: number;
  y: number;
  z: number;
  pitch: number;
  roll: number;
  // Arch of the back and tail beat, in radians.
  arch: number;
  tail: number;
}

export const POD_SIZE = 5;

// Exit points of two cascades, and the wait before the next leap. They lie in the strip that the
// chase camera always sees: it looks toward the wave, and what is closer or further out is beyond
// the left border. The arcs go from left to right, but each one starts nearer and further left than
// the last: dolphins in the air together are never in line. Then two leave side by side. The second
// cascade comes back much closer, just ahead of the surfer.
const EXITS = [
  { x: 58, z: -18.2, wait: 0.5 },
  { x: 46, z: -18.4, wait: 0.5 },
  { x: 35, z: -17.6, wait: 1 },
  { x: 46, z: -19.1, wait: 0.13 },
  { x: 48.7, z: -17.7, wait: 0.5 },
  { x: 41, z: -16.4, wait: 0.5 },
  { x: 34, z: -15.6, wait: 0.5 },
  { x: 27, z: -13.6, wait: 1 },
  { x: 25.4, z: -13.2, wait: 0.13 },
  { x: 28, z: -11.9, wait: 0.5 },
] as const;

export function planLeaps(seed: number): Leap[] {
  const random = createRandom(seed);
  const leaps: Leap[] = [];
  let start = 0.2;
  for (let i = 0; i < POD_SIZE * 2; i++) {
    const { x, z, wait } = EXITS[i];
    const twin = i % POD_SIZE >= POD_SIZE - 2;
    const finale = twin && i >= POD_SIZE;
    const height = finale ? 3.9 : randomBetween(random, 2.9, 3.8);
    leaps.push({
      start,
      duration: 0.95 + height * 0.21,
      height,
      x: x - 0.6 * (i < POD_SIZE ? start : 0) + (twin ? 0 : randomBetween(random, -0.8, 0.8)),
      z: z + (twin ? 0 : randomBetween(random, -0.3, 0.3)),
      advance: 1.4,
      across: twin ? 2.4 : randomBetween(random, 2.3, 2.9),
      yaw: twin ? -0.88 : randomBetween(random, -1, -0.74),
      roll: randomBetween(random, -0.35, 0.15),
    });
    start += wait * randomBetween(random, 0.94, 1.06);
  }
  return leaps;
}

// `k` is 0 when the middle of the body leaves the water, 1 when it comes back. The body is out of
// sight before -SUBMERGED and after 1 + SUBMERGED.
export const SUBMERGED = 0.2;

export function poseLeap(leap: Leap, k: number, out: LeapPose): LeapPose {
  const { duration, height } = leap;
  const climb = (4 * height * (1 - 2 * k)) / duration;
  const inAir = smoothstep(-0.1, 0.12, k) * smoothstep(1.15, 0.95, k);
  out.x = leap.x + leap.advance * k * duration;
  out.y = 4 * height * k * (1 - k);
  out.z = leap.z + leap.across * k * duration;
  // Along the path at 7.4 m/s, the head dropping a little ahead to enter cleanly.
  out.pitch = Math.atan2(climb, 7.4) - 0.12 * smoothstep(0.35, 1, k);
  out.roll = leap.roll * Math.sin(clamp(k, 0, 1) * Math.PI);
  out.arch = lerp(0.12, 0.85, smoothstep(0.05, 0.6, k)) - 0.35 * smoothstep(0.92, 1.15, k);
  out.tail = lerp(0.42, 0.1, inAir) * Math.sin((k * duration * 1.9 - 0.12) * Math.PI * 2);
  return out;
}

// Height above the surface of the beak (`end` 1) or of the tail (`end` -1).
export function endHeight(pose: LeapPose, length: number, end: 1 | -1): number {
  const half = pose.arch / 2;
  const reach = Math.abs(half) < 1e-4 ? 0.5 : Math.sin(half) / pose.arch;
  const drop = Math.abs(half) < 1e-4 ? 0 : (1 - Math.cos(half)) / pose.arch;
  return pose.y + length * (end * reach * Math.sin(pose.pitch) - drop * Math.cos(pose.pitch));
}

// Quiet swim far ahead: a back and its fin roll through the surface, three breaths in a row.
const BREATH = 1.9;
export const SWIM_DURATION = BREATH * 3;

export function poseSwim(t: number, out: LeapPose): LeapPose {
  const k = (t / BREATH) % 1;
  const rise = Math.sin(k * Math.PI);
  out.x = 68 - 1.4 * t;
  out.y = -1.15 + 0.97 * smoothstep(0, 1, rise);
  out.z = -25.5 + 0.8 * t;
  out.pitch = 0.3 * Math.cos(k * Math.PI);
  out.roll = 0;
  out.arch = 0.4 * rise;
  out.tail = 0.25 * Math.sin(k * Math.PI * 2);
  return out;
}
