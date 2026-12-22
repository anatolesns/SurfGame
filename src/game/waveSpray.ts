import { type Emitter } from '@src/fx/emitter';
import { SPRAY } from '@src/fx/spray';
import { createSurfacePoint, type WaveSurface } from '@src/wave/surface';

export interface WaveSpray {
  // Water thrown by the wave itself during `dt`.
  update(wave: WaveSurface, waveSpeed: number, dt: number): void;
  // Breath of the barrel, spat toward the open shoulder.
  spit(wave: WaveSurface, u: number): void;
}

export function createWaveSpray({ random, spread, owed, emit }: Emitter): WaveSpray {
  const point = createSurfacePoint();

  // The offshore wind lifts a veil of mist from the crest.
  function featherLip(wave: WaveSurface, waveSpeed: number, dt: number): void {
    for (let i = owed('lip', 130, dt); i > 0; i--) {
      const u = 6 - random() * random() * 15;
      const phase = wave.phaseAt(u);
      if (phase < 2.4 || phase > 6.2) continue;
      wave.sample(u, 12, point);
      const mist = random() < 0.4;
      emit({
        kind: mist ? SPRAY.mist : SPRAY.drops,
        x: point.position.x,
        y: point.position.y + 0.05,
        z: point.position.z + spread(0.1),
        vx: -waveSpeed * 0.35 + spread(0.8),
        vy: 0.8 + random() * 2.2,
        vz: 1.5 + random() * 3,
        size: mist ? 0.7 + random() * 0.9 : 0.25 + random() * 0.4,
        growth: mist ? 2.6 : 1.6,
        seconds: mist ? 1.1 + random() * 0.8 : 0.6 + random() * 0.5,
        opacity: mist ? 0.2 : 0.55,
        drag: mist ? 2.2 : 0.9,
        weight: mist ? 0.12 : 0.75,
      });
    }
  }

  // Splash where the lip lands.
  function crash(wave: WaveSurface, waveSpeed: number, dt: number): void {
    for (let i = owed('impact', 130, dt); i > 0; i--) {
      const u = -6 - random() * 9;
      const phase = wave.phaseAt(u);
      if (phase < 5.75 || phase > 7.6) continue;
      wave.sample(u, 12.3, point);
      const roll = random();
      const kind = roll < 0.42 ? SPRAY.drops : roll < 0.72 ? SPRAY.sheet : SPRAY.puff;
      const soft = kind === SPRAY.puff;
      emit({
        kind,
        x: point.position.x + spread(0.4),
        y: Math.max(0, point.position.y) + random() * 0.3,
        z: point.position.z - random() * 0.5,
        vx: -waveSpeed * 0.5 + spread(1.4),
        vy: (1.6 + random() * 3.4) * Math.sqrt(wave.heightAt(u) / 4.5),
        vz: -1.2 - random() * 2.8,
        size: soft ? 0.9 + random() * 1.1 : 0.5 + random() * 0.9,
        growth: soft ? 2.2 : 1.7,
        seconds: soft ? 0.9 + random() * 0.6 : 0.6 + random() * 0.5,
        opacity: soft ? 0.24 : 0.5,
        drag: soft ? 1.6 : 0.6,
        weight: soft ? 0.35 : 0.85,
      });
    }
  }

  function roll(wave: WaveSurface, waveSpeed: number, dt: number): void {
    for (let i = owed('roller', 60, dt); i > 0; i--) {
      wave.sample(-11 - random() * 34, 13 + random() * 2.4, point);
      if (point.phase < 6.6) continue;
      emit({
        kind: random() < 0.6 ? SPRAY.puff : SPRAY.sheet,
        x: point.position.x,
        y: point.position.y + 0.1,
        z: point.position.z,
        vx: -waveSpeed * 0.7 + spread(0.6),
        vy: 1 + random() * 2.4,
        vz: spread(1),
        size: 1 + random() * 1.5,
        growth: 1.9,
        seconds: 0.8 + random() * 0.7,
        opacity: 0.3,
        drag: 1.4,
        weight: 0.35,
      });
    }
  }

  return {
    update(wave, waveSpeed, dt) {
      featherLip(wave, waveSpeed, dt);
      crash(wave, waveSpeed, dt);
      roll(wave, waveSpeed, dt);
    },
    spit(wave, u) {
      wave.sample(u, 6.2, point);
      const { y, z } = point.position;
      for (let i = 0; i < 110; i++) {
        emit({
          kind: random() < 0.65 ? SPRAY.mist : SPRAY.puff,
          x: u - random() * 3,
          y: y + spread(0.8),
          z: z - 1.2 + spread(0.9),
          vx: 6 + random() * 9,
          vy: spread(1.4) + 0.6,
          vz: spread(1.5) - 0.6,
          size: 0.7 + random() * 1.2,
          growth: 3,
          seconds: 0.7 + random() * 0.9,
          opacity: 0.2,
          drag: 1.5,
          weight: 0.1,
        });
      }
    },
  };
}
