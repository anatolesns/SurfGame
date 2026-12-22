import { Vector3 } from 'three';
import { type RideState } from '@src/ride/state';
import { type SurferRig } from '@src/surfer/types';

export interface Tumble {
  // Throws the rider and the board apart.
  start(state: RideState): void;
  update(dt: number): void;
  // Puts the rider back on the board.
  reset(): void;
}

interface Body {
  velocity: Vector3;
  spin: Vector3;
}

// Falls are played in the frame of the group, which the wave leaves behind.
export function createTumble({ board, body }: SurferRig): Tumble {
  const thrown: Body = { velocity: new Vector3(), spin: new Vector3() };
  const flying: Body = { velocity: new Vector3(), spin: new Vector3() };
  let falling = false;

  function fly(part: typeof board, { velocity, spin }: Body, floor: number, dt: number): void {
    velocity.y -= 9 * dt;
    part.position.addScaledVector(velocity, dt);
    if (part.position.y < floor) {
      // The water swallows the fall.
      part.position.y = floor;
      velocity.multiplyScalar(Math.exp(-6 * dt));
      spin.multiplyScalar(Math.exp(-3 * dt));
    }
    part.rotation.x += spin.x * dt;
    part.rotation.y += spin.y * dt;
    part.rotation.z += spin.z * dt;
  }

  return {
    start(state) {
      falling = true;
      const forward = Math.min(4, state.speed * 0.3);
      thrown.velocity.set(forward, 3.2, -1.2);
      thrown.spin.set(1.6, 0.7, -3.4);
      flying.velocity.set(-0.6, 4.6, 1.1);
      flying.spin.set(3.1, 2.2, 4.2);
    },
    update(dt) {
      if (!falling) return;
      fly(body, thrown, -0.9, dt);
      fly(board, flying, -0.1, dt);
    },
    reset() {
      falling = false;
      for (const part of [board, body]) {
        part.position.set(0, 0, 0);
        part.rotation.set(0, 0, 0);
      }
    },
  };
}
