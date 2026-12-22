import { clamp, damp, lerp, saturate, smoothstep } from '@src/core/math';
import { type Break, type RideEvent, type RideInput, type RideState } from '@src/ride/state';
import { PHASE, PROFILE } from '@src/wave/profile';
import { type WaveSurface } from '@src/wave/surface';

// Push of the wave in the pocket, in m/s2.
const PUSH = 4;
export const MAX_TURN = 3.2;

// Strongest under the lip, fading on the shoulder. Left alone, the board settles where this
// makes it as fast as the break: just ahead of the lip.
export function wavePower(phase: number): number {
  return lerp(0.52, 1, smoothstep(0.2, 3.3, phase)) - 0.08 * smoothstep(3.8, 5.5, phase);
}

// Where the board settles when the player lets go: mid-face, or the heart of the barrel.
function restingHeading(state: RideState): number {
  const target = lerp(6.6, 6, state.tube);
  return clamp((target - state.skin) * lerp(0.2, 0.32, state.tube), -0.55, 0.55);
}

function steer(state: RideState, input: RideInput, dt: number): void {
  const stiff = 0.25 * saturate((state.speed - 9) / 9) + 0.18 * input.tuck;
  const nimble = MAX_TURN * (1 - stiff) * (1 - 0.35 * state.tube);
  const idle = clamp((restingHeading(state) - state.heading) * 2.6, -1.9, 1.9);
  let target = lerp(idle, input.steer * nimble, smoothstep(0, 0.25, Math.abs(input.steer)));

  // The trough and the lip turn the board back by themselves: nobody gets stuck.
  const low = saturate((PROFILE.trough + 0.8 - state.skin) / 1.6);
  if (state.heading < 0.1) target = lerp(target, nimble, low);
  if (state.tube > 0.3) {
    const drift = clamp((state.skin - 6) / 2.4, -1, 1);
    target -= drift * Math.abs(drift) * 3.4 * state.tube;
  }
  // Nobody turns past the vertical by accident. Cutbacks need room, but only on the shoulder.
  const ahead = state.heading + state.turnRate * 0.1;
  const steepest = lerp(-2.2, -1.2, smoothstep(1.2, 2.1, state.surface.phase));
  if (target > 0) target *= saturate((1.35 - ahead) / 0.4);
  else target *= saturate((ahead - steepest) / 0.4);
  state.turnRate = damp(state.turnRate, target, 10, dt);
  state.heading += state.turnRate * dt;
}

function accelerate(
  state: RideState,
  input: RideInput,
  slope: number,
  { speed: waveSpeed, cruise, squeeze }: Break,
  dt: number,
): void {
  const { speed, skin, turnRate, heading } = state;
  const height = (skin - PROFILE.trough) / (PROFILE.tip - PROFILE.trough);
  let push = PUSH * wavePower(state.surface.phase);

  // Pumping: turning up from the bottom and down from the top is where speed comes from.
  const hard = Math.abs(turnRate) / MAX_TURN;
  if (turnRate > 0 && heading < 1) push += 4.2 * hard * smoothstep(0.42, 0.12, height);
  if (turnRate < 0 && heading > -0.8) push += 3.2 * hard * smoothstep(0.58, 0.85, height);
  push -= 1.6 * hard * smoothstep(0.28, 0.42, height) * smoothstep(0.75, 0.6, height);

  push += input.tuck * 1.5;
  push -= input.stall * 5.5;
  // In the barrel a high line is a fast line, but the wave slowly closes in.
  push += state.tube * clamp((skin - 5.9) * 1.1, -1.4, 1.6);
  push -= squeeze * state.covered;
  // Flat water has nothing to give.
  push -= Math.max(0, PROFILE.trough + 0.2 - skin) * 0.16 * speed;

  const drag = (PUSH / (cruise * cruise)) * speed * speed;
  // Only a share of real gravity: all of it makes the board bolt.
  const gravity = -9.81 * 0.6 * slope;
  state.speed = clamp(speed + (push - drag + gravity) * dt, 3.5, waveSpeed * 2.1);
}

function launch(state: RideState, climb: number, waveSpeed: number, events: RideEvent[]): void {
  const lift = climb * 0.9 + 3.4 * state.charge;
  state.mode = 'airborne';
  state.velocity.set(
    Math.max(state.speed * Math.cos(state.heading) * 0.96 - waveSpeed, -0.6),
    lift,
    -0.6,
  );
  state.freeToSpin = false;
  state.spin = 0;
  state.spinRate = 0;
  state.flightSeconds = 0;
  state.grabSeconds = 0;
  state.launchHeight = state.position.y;
  state.peakHeight = state.position.y;
  state.charge = 0;
  events.push({ type: 'launch', lift, phase: state.surface.phase });
}

export function stepSurfing(
  state: RideState,
  input: RideInput,
  wave: WaveSurface,
  pace: Break,
  dt: number,
  events: RideEvent[],
): void {
  const { surface } = state;
  const waveSpeed = pace.speed;
  steer(state, input, dt);

  const cos = Math.cos(state.heading);
  const sin = Math.sin(state.heading);
  state.forward
    .copy(surface.along)
    .multiplyScalar(cos)
    .addScaledVector(surface.up, sin)
    .normalize();
  accelerate(state, input, state.forward.y, pace, dt);

  // Turns cost some ground, but the wave keeps carrying the board along.
  const drive = lerp(cos, 1, 0.35 * saturate(cos));
  const du = state.speed * drive * surface.along.x - waveSpeed;
  const climb = state.speed * sin * 0.86;
  state.u += du * dt;
  state.skin += ((climb - du * surface.shear) / surface.stretch) * dt;
  state.skin = Math.max(state.skin, 0.8);

  const released = !input.pop && state.charge > 0.15;
  if (state.skin > PROFILE.tip - 0.5) {
    const steep = climb > 3.4 || (state.charge > 0.15 && climb > 1.2);
    if (steep && surface.phase < PHASE.landing) {
      launch(state, climb, waveSpeed, events);
      return;
    }
    state.skin = PROFILE.tip - 0.5;
    if (state.heading > 0) {
      state.heading *= 0.4;
      state.turnRate = -2.4;
      events.push({ type: 'bounce' });
    }
  } else if (released && state.tube < 0.3) {
    events.push({ type: 'hop' });
  }
  state.charge = input.pop ? Math.min(1, state.charge + dt / 0.55) : 0;

  wave.sample(state.u, state.skin, surface);
  state.position.copy(surface.position);
  state.normal.copy(surface.normal);
  const covered = smoothstep(3.7, 7.2, state.skin + 2) * smoothstep(10.5, 9, state.skin);
  state.tube = damp(state.tube, smoothstep(4.1, 5.3, surface.phase) * covered, 8, dt);
  state.covered = state.tube > 0.5 ? state.covered + dt : Math.max(0, state.covered - 4 * dt);
  state.danger = smoothstep(7.02, 7.5, surface.phase);

  const outside = state.skin < PROFILE.trough + 0.9 && surface.phase > 6.3;
  if (surface.phase > 7.62) fall(state, 'foam', events);
  else if (outside) fall(state, 'lip', events);
}

export function fall(state: RideState, cause: 'foam' | 'landing' | 'lip', events: RideEvent[]) {
  state.mode = 'fallen';
  events.push({ type: 'fall', cause });
}
