import { type RideState } from '@src/ride/state';

export interface Turn {
  side: 'top' | 'bottom';
  // Change of heading, in radians.
  swing: number;
  // Fastest rotation reached, in rad/s.
  sharpness: number;
  // Highest landmark and most critical phase of the wave reached during the turn.
  skin: number;
  phase: number;
  speed: number;
}

export interface TurnDetector {
  // Returns a turn on the step where it ends.
  watch(state: RideState, dt: number): Turn | undefined;
  reset(): void;
}

const START_RATE = 1.1;

export function createTurnDetector(): TurnDetector {
  let turn: Turn | undefined;

  return {
    watch(state, dt) {
      const { turnRate, skin, speed } = state;
      if (state.mode !== 'surfing') {
        turn = undefined;
        return undefined;
      }
      if (!turn) {
        const side = turnRate > START_RATE ? 'bottom' : turnRate < -START_RATE ? 'top' : undefined;
        if (side) turn = { side, swing: 0, sharpness: 0, skin, phase: state.surface.phase, speed };
        return undefined;
      }
      const rate = turn.side === 'bottom' ? turnRate : -turnRate;
      if (rate > 0.55) {
        turn.swing += rate * dt;
        turn.sharpness = Math.max(turn.sharpness, rate);
        turn.skin = Math.max(turn.skin, skin);
        turn.phase = Math.max(turn.phase, state.surface.phase);
        turn.speed = Math.max(turn.speed, speed);
        return undefined;
      }
      const done = turn;
      turn = undefined;
      return done;
    },
    reset() {
      turn = undefined;
    },
  };
}
