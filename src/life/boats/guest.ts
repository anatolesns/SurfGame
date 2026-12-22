import { monotoneCurve } from '@src/core/curve';
import { createRandom, randomBetween } from '@src/core/random';
import { type Particle, type Spray } from '@src/life/effects/spray';
import { SPRAY } from '@src/life/effects/sprayAtlas';

// A boat that comes alongside for a few seconds when nobody is around to cheer. It enters by the
// left border of the chase camera, keeps pace, then falls back. Its lane is free: everything that
// is moored stays further out. Positions are in the wave frame.
const TIMES = [0, 4, 7.6, 11.2];
export const GUEST_DURATION = 11.2;
const x = monotoneCurve(TIMES, [18, 64, 60, 16]);
const z = monotoneCurve(TIMES, [-38, -22.8, -22.4, -34]);

export interface GuestPose {
  x: number;
  z: number;
  yaw: number;
  // Bow up when it accelerates.
  pitch: number;
  // Speed gained on the wave.
  gain: number;
}

export function poseGuest(t: number, out: GuestPose): GuestPose {
  out.x = x(t);
  out.z = z(t);
  out.gain = (x(t + 0.1) - x(t - 0.1)) * 5;
  const side = (z(t + 0.1) - z(t - 0.1)) * 5;
  out.yaw = -Math.atan2(side, 14);
  out.pitch = 0.055 + 0.006 * out.gain;
  return out;
}

export interface Wake {
  // `forward` is the speed through the water.
  update(dt: number, x: number, z: number, forward: number): void;
}

const INTERVAL = 0.05;

// Bow wave, propeller wash and foam left behind a planing hull.
export function createWake(spray: Spray): Wake {
  const random = createRandom(77);
  const between = (min: number, max: number) => randomBetween(random, min, max);
  let debt = 0;
  const drop: Particle = {
    x: 0,
    y: 0.05,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    delay: 0,
    life: 1,
    from: 0,
    to: 0,
    kind: SPRAY.mist,
    spin: 0,
    opacity: 1,
    weight: 0,
  };
  const throwFrom = (atX: number, atZ: number, vx: number, vy: number, vz: number) => {
    drop.x = atX;
    drop.z = atZ;
    drop.vx = vx;
    drop.vy = vy;
    drop.vz = vz;
    drop.spin = between(0, Math.PI * 2);
  };
  const look = (kind: number, life: number, from: number, to: number, opacity: number) => {
    drop.kind = kind;
    drop.life = life;
    drop.from = from;
    drop.to = to;
    drop.opacity = opacity;
  };

  function tick(atX: number, atZ: number, forward: number): void {
    const force = Math.min(1, Math.max(0, forward - 3) / 9);
    for (const side of [-1, 1]) {
      throwFrom(
        atX + between(1, 1.9),
        atZ + side * 0.75,
        forward * 0.5,
        between(1.2, 2.2),
        side * 3,
      );
      look(SPRAY.drops, between(0.5, 0.8), 0.45, between(1.1, 1.8), 0.95 * force);
      drop.weight = 0.7;
      spray.emit(drop);
      throwFrom(atX + between(-0.4, 1.4), atZ + side * 0.95, forward * 0.6, 0.35, side * 1.5);
      look(SPRAY.mist, between(0.35, 0.5), 0.35, between(0.9, 1.3), 0.6 * force);
      drop.weight = 0.2;
      spray.emit(drop);
    }
    throwFrom(
      atX - 3.5,
      atZ + between(-0.4, 0.4),
      forward * 0.3,
      between(1, 2),
      between(-0.5, 0.5),
    );
    look(SPRAY.drops, between(0.5, 0.75), 0.4, between(1, 1.5), 0.8 * force);
    drop.weight = 0.6;
    spray.emit(drop);
    throwFrom(atX - 3.8 + between(-0.5, 0.5), atZ + between(-0.45, 0.45), 0, 0, 0);
    look(SPRAY.ring, 3.2, between(1.4, 2.2), between(3, 4.6), force);
    drop.weight = 0;
    spray.emit(drop);
  }

  return {
    update(dt, atX, atZ, forward) {
      debt += dt;
      // Spread along the way covered since the last frame.
      for (; debt > INTERVAL; debt -= INTERVAL) tick(atX - forward * debt, atZ, forward);
    },
  };
}
