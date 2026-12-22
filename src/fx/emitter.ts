import { type Random } from '@src/core/random';
import { type Particle, type Spray, SPRAY } from '@src/fx/spray';

export interface Emitter {
  readonly random: Random;
  // Uniform in [-amount, amount].
  spread(amount: number): number;
  // Number of particles owed by a source since the last frame, for a rate per second.
  owed(source: string, rate: number, dt: number): number;
  emit(values: Partial<Particle>): void;
}

export function createEmitter(spray: Spray): Emitter {
  const { random } = spray;
  const debts = new Map<string, number>();
  const particle: Particle = {
    kind: SPRAY.drops,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 1,
    growth: 1,
    seconds: 1,
    opacity: 1,
    drag: 0,
    weight: 1,
  };
  return {
    random,
    spread: (amount) => (random() - 0.5) * 2 * amount,
    owed(source, rate, dt) {
      const debt = (debts.get(source) ?? 0) + rate * dt;
      debts.set(source, debt % 1);
      return Math.min(Math.floor(debt), 60);
    },
    emit(values) {
      spray.emit(Object.assign(particle, values));
    },
  };
}
