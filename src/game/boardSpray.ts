import { Vector3 } from 'three';
import { saturate, smoothstep } from '@src/core/math';
import { type Emitter } from '@src/fx/emitter';
import { type Jet, type Roost } from '@src/fx/roost';
import { SPRAY } from '@src/fx/spray';
import { type RideState } from '@src/ride/state';

export interface BoardSpray {
  // Water thrown by the board during `dt`.
  update(state: RideState, waveSpeed: number, time: number, dt: number): void;
  // Splash of a landing or a fall. `strength` in [0, 1].
  splash(position: Vector3, strength: number): void;
}

export function createBoardSpray(
  { random, spread, owed, emit }: Emitter,
  roost: Roost,
): BoardSpray {
  const jet: Jet = {
    position: new Vector3(),
    top: new Vector3(),
    base: new Vector3(),
    strength: 0,
  };
  const outside = new Vector3();

  function carve(state: RideState, waveSpeed: number, time: number, dt: number): void {
    const { surface, forward, position, turnRate, speed, heading } = state;
    const pressure = smoothstep(0.5, 2.4, Math.abs(turnRate)) * smoothstep(5, 11, speed);
    const side = Math.sign(turnRate) || 1;
    // Away from the center of the turn, along the water.
    outside
      .copy(surface.along)
      .multiplyScalar(Math.sin(heading) * side)
      .addScaledVector(surface.up, -Math.cos(heading) * side);

    const throwing = (3.4 + speed * 0.36) * (0.3 + 0.7 * pressure) * (0.86 + 0.28 * random());
    jet.strength = pressure;
    jet.position.copy(position).addScaledVector(forward, -0.5).addScaledVector(outside, 0.1);
    jet.top
      .copy(outside)
      .multiplyScalar(throwing)
      .addScaledVector(surface.normal, 2.8 * pressure + 0.5)
      .addScaledVector(forward, speed * 0.42);
    jet.top.x -= waveSpeed;
    jet.top.y += 3 * pressure;
    jet.base
      .copy(outside)
      .multiplyScalar(0.7)
      .addScaledVector(forward, speed * 0.12);
    jet.base.x -= waveSpeed;
    roost.push(jet, time);

    for (let i = owed('rail', 260 * pressure, dt); i > 0; i--) {
      const reach = 0.35 + random() * 0.85;
      const back = -0.2 - random() * 0.6;
      const mist = random() < 0.24;
      emit({
        kind: mist ? SPRAY.mist : random() < 0.8 ? SPRAY.drops : SPRAY.sheet,
        x: position.x + forward.x * back + spread(0.06),
        y: position.y + forward.y * back + 0.03,
        z: position.z + forward.z * back + spread(0.06),
        vx: jet.base.x + (jet.top.x - jet.base.x) * reach + spread(0.5),
        vy: jet.base.y + (jet.top.y - jet.base.y) * reach + spread(0.5),
        vz: jet.base.z + (jet.top.z - jet.base.z) * reach + spread(0.5),
        size: mist ? 0.6 + random() * 0.6 : 0.16 + random() * 0.34,
        growth: mist ? 2.8 : 2.2,
        seconds: 0.45 + random() * 0.55,
        opacity: mist ? 0.14 : 0.6,
        drag: mist ? 2.4 : 0.8,
        weight: mist ? 0.25 : 0.9,
      });
    }
  }

  // Small rooster tail whenever the board planes.
  function plane(state: RideState, waveSpeed: number, dt: number): void {
    const { forward, position, speed } = state;
    for (let i = owed('tail', 38 * smoothstep(6, 12, speed), dt); i > 0; i--) {
      emit({
        kind: random() < 0.7 ? SPRAY.drops : SPRAY.sheet,
        x: position.x - forward.x * 0.85,
        y: position.y - forward.y * 0.85 + 0.03,
        z: position.z - forward.z * 0.85 + spread(0.12),
        vx: forward.x * speed * 0.5 - waveSpeed + spread(0.5),
        vy: forward.y * speed * 0.5 + 0.9 + random() * 1.3,
        vz: forward.z * speed * 0.5 + spread(0.7),
        size: 0.18 + random() * 0.26,
        growth: 1.8,
        seconds: 0.3 + random() * 0.3,
        opacity: 0.45,
        drag: 0.8,
        weight: 0.9,
      });
    }
  }

  return {
    update(state, waveSpeed, time, dt) {
      if (state.mode !== 'surfing') return;
      carve(state, waveSpeed, time, dt);
      plane(state, waveSpeed, dt);
    },
    splash(position, strength) {
      const force = saturate(strength);
      for (let i = 0; i < 26 + 90 * force; i++) {
        const angle = random() * Math.PI * 2;
        const out = (0.8 + random() * 3.6) * (0.5 + force);
        const roll = random();
        const kind = roll < 0.6 ? SPRAY.drops : roll < 0.8 ? SPRAY.sheet : SPRAY.puff;
        emit({
          kind,
          x: position.x + Math.cos(angle) * 0.35,
          y: position.y + 0.05,
          z: position.z + Math.sin(angle) * 0.35,
          vx: Math.cos(angle) * out - 2.5,
          vy: (1.4 + random() * 4.4) * (0.45 + 0.75 * force),
          vz: Math.sin(angle) * out,
          size: 0.28 + random() * 0.6 * (0.6 + force),
          growth: 2.3,
          seconds: 0.55 + random() * 0.65,
          opacity: kind === SPRAY.puff ? 0.18 : 0.5,
          drag: kind === SPRAY.puff ? 1.6 : 0.6,
          weight: kind === SPRAY.puff ? 0.4 : 0.9,
        });
      }
    },
  };
}
