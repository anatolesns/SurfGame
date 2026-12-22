import { monotoneCurve } from '@src/core/curve';
import { damp, smoothstep } from '@src/core/math';
import { createRandom, randomBetween } from '@src/core/random';

// White terns leaving the water together. Every bird chases its own moving place in the flock and
// keeps clear of the others, so the shape stays loose. Positions are in the frame of the wave.
export interface Flock {
  readonly size: number;
  // x, y, z of every bird, then their velocities and their sideways acceleration.
  readonly positions: Float32Array;
  readonly velocities: Float32Array;
  readonly turns: Float32Array;
  // Seconds in the air, negative while waiting.
  readonly airtime: Float32Array;
  readonly active: boolean;
  takeOff(): void;
  step(dt: number, speed: number): void;
}

const SIZE = 25;
const DURATION = 11;
// They leave the channel, come close across the open sky, then climb away over the wave.
const TIMES = [-1, 0, 1.4, 2.9, 4.6, 6.4, 8.4, 11];
const PATH = [
  monotoneCurve(TIMES, [64, 59, 48.5, 37, 29, 28, 40, 86]),
  monotoneCurve(TIMES, [0, 0.5, 3, 6.3, 9.5, 13, 18.5, 30]),
  monotoneCurve(TIMES, [-25, -23.5, -19, -13, -5.5, 4.5, 21, 58]),
];
const CLEARANCE = 1.5;

export function createFlock(seed: number): Flock {
  const random = createRandom(seed);
  const between = (min: number, max: number) => randomBetween(random, min, max);
  const positions = new Float32Array(SIZE * 3);
  const velocities = new Float32Array(SIZE * 3);
  const turns = new Float32Array(SIZE);
  const airtime = new Float32Array(SIZE);
  const places = new Float32Array(SIZE * 3);
  const phases = new Float32Array(SIZE);
  const pull = [0, 0, 0];
  let clock = DURATION;

  function tick(dt: number, speed: number): void {
    clock += dt;
    for (let i = 0; i < SIZE; i++) {
      airtime[i] += dt;
      const at = i * 3;
      if (airtime[i] < 0) {
        positions[at] -= speed * dt;
        velocities[at] = -speed;
        continue;
      }
      const t = airtime[i];
      const open = 0.45 + 0.75 * smoothstep(0.5, 5, t);
      for (let axis = 0; axis < 3; axis++) {
        const wander = Math.sin(clock * (1.1 + axis * 0.27) + phases[i] * (axis + 1)) * 0.75;
        const target = PATH[axis](t) + (places[at + axis] + wander) * open;
        const drift = (PATH[axis](t + 0.1) - PATH[axis](t)) * 10;
        pull[axis] = (target - positions[at + axis]) * 5.5 + (drift - velocities[at + axis]) * 3.1;
      }
      for (let j = 0; j < SIZE; j++) {
        if (j === i || airtime[j] < 0) continue;
        const dx = positions[at] - positions[j * 3];
        const dy = positions[at + 1] - positions[j * 3 + 1];
        const dz = positions[at + 2] - positions[j * 3 + 2];
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-3;
        if (distance > CLEARANCE) continue;
        const push = ((1 - distance / CLEARANCE) * 34) / distance;
        pull[0] += dx * push;
        pull[1] += dy * push;
        pull[2] += dz * push;
      }
      const force = Math.hypot(pull[0], pull[1], pull[2]);
      const limit = force > 26 ? 26 / force : 1;
      for (let axis = 0; axis < 3; axis++) {
        velocities[at + axis] += pull[axis] * limit * dt;
        positions[at + axis] += velocities[at + axis] * dt;
      }
      turns[i] = damp(turns[i], pull[2] * limit, 7, dt);
    }
  }

  return {
    size: SIZE,
    positions,
    velocities,
    turns,
    airtime,
    get active() {
      return clock < DURATION;
    },

    takeOff() {
      clock = 0;
      velocities.fill(0);
      turns.fill(0);
      for (let i = 0; i < SIZE; i++) {
        const at = i * 3;
        // Neighbours leave one after the other.
        const rank = i / (SIZE - 1);
        airtime[i] = -(rank * 1.5 + between(0, 0.25));
        positions[at] = 62 + (rank - 0.5) * 12 + between(-1.4, 1.4);
        positions[at + 1] = 0;
        positions[at + 2] = -24.5 + between(-2.8, 2.8);
        phases[i] = between(0, Math.PI * 2);
        const angle = between(0, Math.PI * 2);
        const reach = Math.sqrt(between(0.04, 1));
        places[at] = Math.cos(angle) * reach * 5.5;
        places[at + 1] = between(-2, 2);
        places[at + 2] = Math.sin(angle) * reach * 4.6;
      }
    },

    step(dt, speed) {
      if (clock < DURATION) tick(Math.min(dt, 1 / 30), speed);
    },
  };
}
