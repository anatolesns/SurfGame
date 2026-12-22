import { damp, lerp, saturate, smoothstep } from '@src/core/math';
import { grabFor } from '@src/game/surferMotion';
import { stepRide } from '@src/ride/ride';
import { createRideState, type RideEvent, type RideInput, type RideState } from '@src/ride/state';
import { createJudge, type Judge, type ScoredMove } from '@src/score/judge';
import { type CrestMap } from '@src/wave/crest';
import { createWaveDirector, type WaveDirector } from '@src/wave/director';
import { type ProfileTable } from '@src/wave/profile';
import { createWaveSurface, type WaveSurface } from '@src/wave/surface';

export type SessionPhase = 'paddling' | 'riding' | 'fallen';
export type StandUp = 'perfect' | 'good' | 'late';

export type SessionEvent =
  | { type: 'ride'; event: RideEvent }
  | { type: 'move'; move: ScoredMove }
  | { type: 'stand'; quality: StandUp }
  | { type: 'tubeEnter' };

export interface SessionOptions {
  profile: ProfileTable;
  crest: CrestMap;
  seed: number;
  // 0 = gentle all along, 1 = regular progression.
  challenge: number;
  // Skips the paddling, for the ride playing behind the title.
  standing: boolean;
}

export interface Session {
  readonly phase: SessionPhase;
  // Seconds spent in the current phase.
  readonly seconds: number;
  readonly state: RideState;
  readonly director: WaveDirector;
  readonly wave: WaveSurface;
  readonly judge: Judge;
  // Meters of water drawn up the face since the start.
  readonly climb: number;
  // Advances everything by `dt`; the returned events are only valid until the next call.
  step(input: RideInput, dt: number): readonly SessionEvent[];
  // Puts the surfer back on the wave after a fall.
  rescue(): void;
}

// The surfer waits for the swell, still in the water, while the break comes at wave speed.
export const PERFECT_STAND = 2.5;
export const EARLIEST_STAND = 1.6;

export function createSession(options: SessionOptions): Session {
  const { profile, crest } = options;
  const director = createWaveDirector({
    seed: options.seed,
    challenge: options.challenge,
    swell: options.standing ? 4.4 : 2.4,
  });
  crest.update(director.settings);
  const wave = createWaveSurface(profile, crest);
  const judge = createJudge();
  const rideEvents: RideEvent[] = [];
  const events: SessionEvent[] = [];
  let state = createRideState(8, 6, director.speed + 1);
  let phase: SessionPhase = options.standing ? 'riding' : 'paddling';
  let seconds = 0;
  let climb = 0;
  let wasInTube = false;
  let wasPopping = false;

  function settle(): void {
    wave.sample(state.u, state.skin, state.surface);
    const { surface, heading } = state;
    state.position.copy(surface.position);
    state.normal.copy(surface.normal);
    state.forward
      .copy(surface.along)
      .multiplyScalar(Math.cos(heading))
      .addScaledVector(surface.up, Math.sin(heading))
      .normalize();
  }

  function paddle(dt: number): void {
    // Lifted by the swell while the break gets closer, then sliding down with it.
    state.u = 3.6 + director.speed * 0.92 * (PERFECT_STAND - seconds);
    state.skin = lerp(2.2, 10.2, smoothstep(0.1, PERFECT_STAND + 0.1, seconds));
    state.heading = damp(state.heading, lerp(-0.35, -1.05, saturate(seconds / 1.6)), 6, dt);
    state.speed = 4;
    settle();
  }

  function stand(): void {
    const error = Math.abs(seconds - PERFECT_STAND);
    const quality: StandUp =
      error < 0.17 ? 'perfect' : seconds < PERFECT_STAND + 0.4 ? 'good' : 'late';
    phase = 'riding';
    seconds = 0;
    state.heading = -0.85;
    state.speed = director.speed + { perfect: 3.2, good: 1.6, late: 0.8 }[quality];
    events.push({ type: 'stand', quality });
  }

  function ride(input: RideInput, dt: number): void {
    rideEvents.length = 0;
    stepRide(state, input, wave, director, dt, rideEvents);
    for (const event of rideEvents) {
      events.push({ type: 'ride', event });
      if (event.type === 'fall') {
        phase = 'fallen';
        seconds = 0;
      }
    }
    for (const move of judge.watch(state, rideEvents, grabFor(input), director.speed, dt)) {
      events.push({ type: 'move', move });
    }
    const inTube = judge.tubeSeconds > 0;
    if (inTube && !wasInTube) events.push({ type: 'tubeEnter' });
    wasInTube = inTube;
  }

  if (options.standing) settle();
  else paddle(1);

  return {
    director,
    wave,
    judge,
    get phase() {
      return phase;
    },
    get seconds() {
      return seconds;
    },
    get state() {
      return state;
    },
    get climb() {
      return climb;
    },
    step(input, dt) {
      events.length = 0;
      seconds += dt;
      climb += 7 * dt;
      director.update(dt, state.surface.phase);
      crest.update(director.settings);
      if (phase === 'paddling') {
        const pressed = input.pop && !wasPopping;
        if ((pressed && seconds > EARLIEST_STAND) || seconds > 3.1) stand();
        else paddle(dt);
      } else ride(input, dt);
      wasPopping = input.pop;
      return events;
    },
    rescue() {
      state = createRideState(9, 6, director.speed + 1.5);
      settle();
      phase = 'riding';
      seconds = 0;
    },
  };
}
