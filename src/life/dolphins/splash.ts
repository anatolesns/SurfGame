import { createRandom, randomBetween } from '@src/core/random';
import { type Particle, type Spray } from '@src/life/effects/spray';
import { SPRAY } from '@src/life/effects/sprayAtlas';

export interface DolphinSplash {
  // Water thrown where the body meets the surface. `forward` is the speed of the dolphin.
  burst(x: number, z: number, strength: number, forward: number): void;
  // Drops falling from the tail along the arc.
  drip(x: number, y: number, z: number, forward: number): void;
}

export function createDolphinSplash(spray: Spray): DolphinSplash {
  const random = createRandom(31);
  const between = (min: number, max: number) => randomBetween(random, min, max);
  const particle: Particle = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    delay: 0,
    life: 1,
    from: 1,
    to: 1,
    kind: 0,
    spin: 0,
    opacity: 1,
    weight: 0,
  };

  const throwUp = (x: number, z: number, vx: number, vy: number, vz: number) => {
    particle.x = x;
    particle.y = 0.05;
    particle.z = z;
    particle.vx = vx;
    particle.vy = vy;
    particle.vz = vz;
    particle.delay = 0;
    particle.spin = between(0, Math.PI * 2);
  };

  return {
    burst(x, z, strength, forward) {
      const size = 0.55 + 0.45 * strength;
      for (let i = 0; i < 3; i++) {
        throwUp(x + between(-0.3, 0.3), z + between(-0.2, 0.2), forward * 0.12, 0, 0);
        particle.kind = SPRAY.crown;
        particle.delay = i * 0.05;
        particle.life = between(0.55, 0.85);
        particle.from = 0.6 * size;
        particle.to = between(1.5, 2.3) * size;
        particle.opacity = 1;
        particle.weight = 0.12;
        spray.emit(particle);
      }
      const drops = Math.round(4 + 7 * strength);
      for (let i = 0; i < drops; i++) {
        const angle = between(0, Math.PI * 2);
        const out = between(0.3, 1.7) * size;
        throwUp(
          x + Math.cos(angle) * 0.25,
          z + Math.sin(angle) * 0.25,
          forward * between(0.1, 0.32) + Math.cos(angle) * out,
          between(1.6, 4.4) * size,
          Math.sin(angle) * out,
        );
        particle.kind = SPRAY.drops;
        particle.life = between(0.6, 1);
        particle.from = 0.25 * size;
        particle.to = between(0.6, 1.2) * size;
        particle.opacity = 1;
        particle.weight = 0.85;
        spray.emit(particle);
      }
      for (let i = 0; i < 3; i++) {
        throwUp(x, z, forward * 0.15, between(0.4, 1.1), between(-0.5, 0.5));
        particle.kind = SPRAY.mist;
        particle.life = between(0.8, 1.3);
        particle.from = 0.7 * size;
        particle.to = between(1.6, 2.4) * size;
        particle.opacity = 0.42;
        particle.weight = 0.08;
        spray.emit(particle);
      }
      throwUp(x, z, forward * 0.05, 0, 0);
      particle.kind = SPRAY.ring;
      particle.life = 2.6;
      particle.from = 1.1 * size;
      particle.to = 4.2 * size;
      particle.opacity = 0.9;
      particle.weight = 0;
      spray.emit(particle);
    },

    drip(x, y, z, forward) {
      // Uneven, or the trail looks like a dotted line.
      if (random() < 0.35) return;
      throwUp(
        x + between(-0.55, 0.35),
        z + between(-0.25, 0.25),
        forward * between(0.45, 0.95),
        between(-0.9, 0.9),
        between(-0.8, 0.8),
      );
      particle.y = y + between(-0.25, 0.2);
      particle.kind = SPRAY.drops;
      particle.life = between(0.4, 0.9);
      particle.from = between(0.08, 0.2);
      particle.to = between(0.25, 0.95);
      particle.opacity = between(0.35, 0.8);
      particle.weight = 0.9;
      spray.emit(particle);
    },
  };
}
