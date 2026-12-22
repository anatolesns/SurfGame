import { damp } from '@src/core/math';
import { stepFlying } from '@src/ride/flying';
import { type Break, type RideEvent, type RideInput, type RideState } from '@src/ride/state';
import { stepSurfing } from '@src/ride/surfing';
import { waterHeight, type WaveSurface } from '@src/wave/surface';

function stepFallen(state: RideState, wave: WaveSurface, waveSpeed: number, dt: number): void {
  // Left behind by the wave, rolling in the foam.
  const { position } = state;
  state.speed *= Math.exp(-1.6 * dt);
  state.u += (state.speed - waveSpeed * 0.8) * dt;
  position.x = state.u;
  position.y = damp(position.y, waterHeight(wave, position.x, position.z) - 0.2, 3.5, dt);
}

// Advances the ride by `seconds` in ticks of 1/120 s and appends what happened to `events`.
export function stepRide(
  state: RideState,
  input: RideInput,
  wave: WaveSurface,
  pace: Break,
  seconds: number,
  events: RideEvent[],
): void {
  const ticks = Math.max(1, Math.round(seconds * 120));
  const dt = seconds / ticks;
  for (let i = 0; i < ticks; i++) {
    if (state.mode === 'surfing') stepSurfing(state, input, wave, pace, dt, events);
    else if (state.mode === 'airborne') stepFlying(state, input, wave, pace.speed, dt, events);
    else stepFallen(state, wave, pace.speed, dt);
  }
}
