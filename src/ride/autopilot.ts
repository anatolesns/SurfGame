import { type RideInput, type RideState } from '@src/ride/state';
import { type WaveDirector } from '@src/wave/director';

export interface Autopilot {
  drive(state: RideState, director: WaveDirector, dt: number): RideInput;
}

// Rides on its own behind the title screen, and exercises the physics in the tests.
export function createAutopilot(): Autopilot {
  const input: RideInput = { steer: 0, tuck: 0, stall: 0, pop: false };
  let climbing = true;
  let spinning = 0;
  let leaving = false;

  function carve(state: RideState, low: number, high: number): void {
    if (state.skin < low) climbing = true;
    if (state.skin > high) climbing = false;
    const target = climbing ? 1.05 : -0.8;
    input.steer = Math.max(-1, Math.min(1, (target - state.heading) * 1.6));
  }

  return {
    drive(state, director, dt) {
      input.tuck = 0;
      input.stall = 0;
      input.pop = false;
      const { phase } = state.surface;

      if (state.mode === 'airborne') {
        // One full turn when there is time for it, then hands off.
        spinning = state.velocity.y > -3 ? spinning : 0;
        input.steer = Math.abs(state.spin) < 4.6 ? spinning : 0;
        input.pop = state.flightSeconds > 0.25 && state.velocity.y > -4;
        return input;
      }
      // A few seconds in the barrel, then out before it closes.
      if (state.covered > 3.2) leaving = true;
      else if (state.covered === 0 && director.section !== 'hollow') leaving = false;
      if (state.tube > 0.25 || (director.section === 'hollow' && phase > 2.4 && !leaving)) {
        // Hold the barrel: brake in its mouth, take the high line when the foam gets close.
        const wanted = 5.7;
        const hurry = leaving || phase > wanted + 0.4;
        input.stall = !leaving && phase < wanted - 0.5 ? 0.75 : 0;
        input.tuck = hurry ? 1 : 0;
        const line = hurry ? 7 : 5.8;
        input.steer = Math.max(-1, Math.min(1, (line - state.skin) * 0.5 - state.heading * 1.4));
        return input;
      }
      if (phase > 3.4) {
        input.tuck = 1;
        carve(state, 5, 8);
        return input;
      }
      if (phase < 1.35) {
        // Too far on the shoulder: let the wave come back.
        input.stall = 0.6;
      }
      if (director.section === 'ramp' && state.speed > 9 && director.remaining > 1.5) {
        carve(state, 4.6, 14);
        input.pop = climbing && state.skin > 6;
        spinning = director.remaining > 3 ? -1 : 1;
        return input;
      }
      carve(state, 4.7, 9.4 + Math.min(1, dt));
      return input;
    },
  };
}
