import { Vector3 } from 'three';
import { createSurfacePoint, type SurfacePoint } from '@src/wave/surface';

export interface RideInput {
  // [-1, 1]: +1 turns toward the wave, -1 toward the shore.
  steer: number;
  // [0, 1]: crouch and accelerate.
  tuck: number;
  // [0, 1]: drag a hand to slow down.
  stall: number;
  // Held: compress on the water, grab the rail in the air.
  pop: boolean;
}

export type RideMode = 'surfing' | 'airborne' | 'fallen';
export type FallCause = 'foam' | 'landing' | 'lip';
export type LandingQuality = 'clean' | 'sketchy';

export type RideEvent =
  | { type: 'launch'; lift: number; phase: number }
  | { type: 'hop' }
  | { type: 'bounce' }
  | {
      type: 'land';
      quality: LandingQuality;
      halfTurns: number;
      seconds: number;
      height: number;
      grabSeconds: number;
    }
  | { type: 'fall'; cause: FallCause };

// What the wave asks of the surfer.
export interface Break {
  // In m/s: its own speed, and the one it gives for free.
  readonly speed: number;
  readonly cruise: number;
  // Push lost in the barrel, in m/s2 per second spent inside.
  readonly squeeze: number;
}

// Lengths in meters, angles in radians, in the frame of the breaking wave.
export interface RideState {
  mode: RideMode;
  // Place on the wave: distance along the crest, and landmark along the water skin (3 = trough,
  // 12 = lip).
  u: number;
  skin: number;
  // 0 down the line, positive up the face.
  heading: number;
  turnRate: number;
  // Speed over the water's surface, along the heading.
  speed: number;
  // How compressed the surfer is, ready to pop.
  charge: number;
  // How covered by the lip, in [0, 1].
  tube: number;
  // Seconds spent deep in the barrel. The longer the stay, the harder it is to come out.
  covered: number;
  // How close the foam is behind, in [0, 1].
  danger: number;
  position: Vector3;
  // Used off the water.
  velocity: Vector3;
  // Board axes.
  forward: Vector3;
  normal: Vector3;
  surface: SurfacePoint;
  // Current flight. The key that led to the lip must be released before it spins the board.
  freeToSpin: boolean;
  spin: number;
  spinRate: number;
  // Rough time left before touching the water, infinite on the way up.
  landingIn: number;
  flightSeconds: number;
  grabSeconds: number;
  launchHeight: number;
  peakHeight: number;
}

export function createRideState(u: number, skin: number, speed: number): RideState {
  return {
    mode: 'surfing',
    u,
    skin,
    heading: 0,
    turnRate: 0,
    speed,
    charge: 0,
    tube: 0,
    covered: 0,
    danger: 0,
    position: new Vector3(),
    velocity: new Vector3(),
    forward: new Vector3(1, 0, 0),
    normal: new Vector3(0, 1, 0),
    surface: createSurfacePoint(),
    freeToSpin: false,
    spin: 0,
    spinRate: 0,
    landingIn: Infinity,
    flightSeconds: 0,
    grabSeconds: 0,
    launchHeight: 0,
    peakHeight: 0,
  };
}
