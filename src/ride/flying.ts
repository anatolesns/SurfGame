import { clamp, damp, wrapAngle } from '@src/core/math';
import { type RideEvent, type RideInput, type RideState } from '@src/ride/state';
import { fall } from '@src/ride/surfing';
import { PROFILE } from '@src/wave/profile';
import { createSurfacePoint, type WaveSurface } from '@src/wave/surface';

const MAX_SPIN = 6.6;

const probe = createSurfacePoint();

// Landmark of the face under a point, searching up from the trough.
export function faceBelow(wave: WaveSurface, u: number, z: number): number {
  let low: number = PROFILE.trough;
  let high = 7.6;
  if (z <= wave.sample(u, low, probe).position.z) return low;
  if (z >= wave.sample(u, high, probe).position.z) return high;
  for (let i = 0; i < 14; i++) {
    const middle = (low + high) / 2;
    if (wave.sample(u, middle, probe).position.z < z) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function land(
  state: RideState,
  skin: number,
  wave: WaveSurface,
  waveSpeed: number,
  events: RideEvent[],
): void {
  const halfTurns = Math.round(state.spin / Math.PI);
  const degrees = (Math.abs(wrapAngle(state.spin - halfTurns * Math.PI)) * 180) / Math.PI;
  if (degrees > 74) {
    fall(state, 'landing', events);
    return;
  }
  state.mode = 'surfing';
  state.skin = skin;
  state.heading = -0.5;
  state.turnRate = 0;
  const quality = degrees > 48 ? 'sketchy' : 'clean';
  state.speed = Math.max(state.speed, waveSpeed) * (quality === 'clean' ? 1.06 : 0.8);
  wave.sample(state.u, skin, state.surface);
  events.push({
    type: 'land',
    quality,
    halfTurns: Math.abs(halfTurns),
    seconds: state.flightSeconds,
    height: state.peakHeight - state.launchHeight,
    grabSeconds: state.grabSeconds,
  });
}

export function stepFlying(
  state: RideState,
  input: RideInput,
  wave: WaveSurface,
  waveSpeed: number,
  dt: number,
  events: RideEvent[],
): void {
  const { position, velocity } = state;
  state.flightSeconds += dt;
  if (input.pop && state.flightSeconds > 0.12) state.grabSeconds += dt;

  // Without input the board eases to the nearest half turn, ready to land. Close to the water the
  // surfer spots the landing and does it anyway, unless the board is really across.
  state.freeToSpin ||= input.steer < 0.3;
  const left = Math.round(state.spin / Math.PI) * Math.PI - state.spin;
  const spotting = state.landingIn < 0.3 && Math.abs(left) < (62 * Math.PI) / 180;
  const spinning = state.freeToSpin && Math.abs(input.steer) > 0.1 && !spotting;
  const target = spinning ? input.steer * MAX_SPIN : clamp(left * 7, -MAX_SPIN, MAX_SPIN);
  state.spinRate = damp(state.spinRate, target, 9, dt);
  state.spin += state.spinRate * dt;

  velocity.y -= 10.2 * dt;
  // The wave moves on underneath: drift back over the face to land on it, clear of the lip.
  const lip = wave.sample(state.u, PROFILE.tip, probe).position.z;
  const landing = Math.min(wave.sample(state.u, 6.6, probe).position.z, lip - 0.5);
  velocity.z = damp(velocity.z, clamp((landing - position.z) * 2.6, -4, 4), 5, dt);
  position.addScaledVector(velocity, dt);
  state.u = position.x;
  state.peakHeight = Math.max(state.peakHeight, position.y);
  state.danger = 0;
  state.tube = damp(state.tube, 0, 6, dt);

  // Nose up while climbing, nose down to match the face when dropping back.
  const pitch = clamp(velocity.y * 0.1, -0.85, 0.7);
  state.forward.set(Math.cos(pitch), Math.sin(pitch), 0);
  state.normal.set(-Math.sin(pitch), Math.cos(pitch), -0.25).normalize();

  state.landingIn = Infinity;
  if (velocity.y > 0) return;
  const skin = faceBelow(wave, state.u, position.z);
  const height = position.y - wave.sample(state.u, skin, probe).position.y;
  state.landingIn = height / Math.max(0.5, -velocity.y);
  if (height <= 0.05) land(state, skin, wave, waveSpeed, events);
}
