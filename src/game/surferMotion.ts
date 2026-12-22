import { type Group, Matrix4, Quaternion, Vector3 } from 'three';
import { damp, lerp, saturate } from '@src/core/math';
import { type Session } from '@src/game/session';
import { type RideInput, type RideState } from '@src/ride/state';
import { MAX_TURN } from '@src/ride/surfing';
import { FULL_ROLL } from '@src/surfer/motion/riding';
import { type Grab, type SurferPose } from '@src/surfer/types';

export interface SurferMotion {
  readonly pose: SurferPose;
  // Sudden compression of the legs, for landings and hops.
  absorb(amount: number): void;
  // Raises the arms for a moment.
  claim(): void;
  // Places the group on the wave and refreshes the pose.
  apply(group: Group, session: Session, input: RideInput, dt: number): void;
  // Forgets the past, lying on the board or standing.
  reset(prone: boolean): void;
}

// The rail to grab is chosen by the direction held in the air.
export function grabFor(input: RideInput): Grab {
  if (input.tuck > 0.5) return 'method';
  if (input.stall > 0.5) return 'melon';
  return input.steer < -0.4 ? 'mute' : 'indy';
}

export function createSurferMotion(): SurferMotion {
  const pose: SurferPose = {
    prone: 0,
    stroke: 0,
    lean: 0,
    crouch: 0.3,
    twist: 0,
    tail: 0,
    tube: 0,
    air: 0,
    grab: 'indy',
    grabAmount: 0,
    fall: 0,
    claim: 0,
    wind: 0,
  };
  const right = new Vector3();
  const up = new Vector3();
  const vertical = new Vector3(0, 1, 0);
  const basis = new Matrix4();
  const wanted = new Quaternion();
  // Orientation before the lean and the spins.
  const board = new Quaternion();
  let compression = 0;
  let claimSeconds = 0;

  let settled = false;

  function orient(group: Group, state: RideState, dt: number): void {
    const flying = state.mode === 'airborne';
    // On a steep wall the board sinks its rail and the rider stays closer to the vertical.
    up.copy(state.normal).lerp(vertical, flying ? 0 : lerp(0.34, 0.46, state.tube));
    right.crossVectors(state.forward, up).normalize();
    up.crossVectors(right, state.forward).normalize();
    wanted.setFromRotationMatrix(basis.makeBasis(state.forward, up, right));
    board.slerp(wanted, settled ? 1 - Math.exp((flying ? -14 : -26) * dt) : 1);
    group.quaternion.copy(board);
    settled = true;
  }

  return {
    pose,
    absorb(amount) {
      compression = Math.max(compression, amount);
    },
    claim() {
      claimSeconds = 1.7;
    },
    reset(prone) {
      Object.assign(pose, { prone: prone ? 1 : 0, lean: 0, twist: 0, air: 0, grabAmount: 0 });
      Object.assign(pose, { fall: 0, claim: 0, tube: 0 });
      compression = 0;
      claimSeconds = 0;
      settled = false;
    },
    apply(group, { state, phase, director }, input, dt) {
      const paddling = phase === 'paddling';
      pose.prone = damp(pose.prone, paddling ? 1 : 0, 9, dt);
      pose.stroke += dt * 1.15;
      const surfing = state.mode === 'surfing';
      const flying = state.mode === 'airborne';
      const turn = surfing ? state.turnRate / MAX_TURN : 0;
      compression = damp(compression, 0, 4.5, dt);
      claimSeconds = Math.max(0, claimSeconds - dt);

      pose.lean = damp(pose.lean, turn, 11, dt);
      pose.twist = damp(pose.twist, surfing ? input.steer * 0.8 + turn * 0.2 : input.steer, 9, dt);
      const legs = Math.max(
        0.24,
        state.charge,
        input.tuck * 0.62,
        state.tube * 0.85,
        Math.abs(turn) * 0.72,
        compression,
      );
      pose.crouch = damp(pose.crouch, legs, 12, dt);
      const sharp = state.turnRate < 0 ? -turn * 0.9 : 0;
      pose.tail = damp(pose.tail, Math.max(input.stall, sharp) - input.tuck * 0.6, 8, dt);
      pose.tube = damp(pose.tube, surfing ? state.tube : 0, 6, dt);
      pose.air = damp(pose.air, flying ? 1 : 0, flying ? 9 : 14, dt);
      const grabbing = flying && input.pop && state.flightSeconds > 0.12;
      if (grabbing && pose.grabAmount < 0.2) pose.grab = grabFor(input);
      pose.grabAmount = damp(pose.grabAmount, grabbing ? 1 : 0, 13, dt);
      pose.fall = damp(pose.fall, state.mode === 'fallen' ? 1 : 0, 7, dt);
      const steady = surfing && Math.abs(turn) < 0.35 && state.tube < 0.3;
      pose.claim = damp(pose.claim, claimSeconds > 0 && steady ? 1 : 0, 6, dt);
      pose.wind = saturate((state.speed + director.speed) / 28);

      orient(group, state, dt);
      group.position.copy(state.position).addScaledVector(up, 0.035);
      if (surfing) group.rotateX(pose.lean * FULL_ROLL);
      if (flying) group.rotateY(-state.spin);
    },
  };
}
