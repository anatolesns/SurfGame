import { type Ambience } from '@src/world/ambience';

// What the living elements need each frame.
export interface LifeFrame {
  // Own clock: does not jump when a ride restarts.
  time: number;
  dt: number;
  travel: number;
  // Smoothed travel speed, in m/s.
  speed: number;
  ambience: Ambience;
}

// Height of the water at a world position, in meters.
export type WaterHeight = (x: number, z: number) => number;
