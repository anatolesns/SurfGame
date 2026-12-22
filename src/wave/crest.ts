import { monotoneCurve } from '@src/core/curve';
import { clamp, smoothstep } from '@src/core/math';
import { createNoise } from '@src/core/noise';
import { PHASE, PROFILE, type ProfileTable } from '@src/wave/profile';

// The wave seen from above, in the frame of the break: u is the distance along the crest,
// 0 where the lip starts to throw, positive ahead on the open face, negative in the foam.
export const CREST = { min: -128, max: 192, samples: 1024, channels: 4 } as const;

export interface CrestSettings {
  // Trough to crest, in meters.
  height: number;
  // Distance along the crest while the lip falls: the width of the barrel's mouth.
  mouth: number;
  // Length of the open barrel behind the mouth.
  tube: number;
  // 1 = regular wall. Larger means a longer, steeper face ahead.
  wall: number;
  // How far the shoulder bends toward the shore, in meters at u = 60.
  bowl: number;
  // Shifts the breaking part along the crest.
  offset: number;
  // Meters travelled along the coast: irregularities belong to the water, not to the break.
  travel: number;
}

export interface CrestMap {
  // Per sample: phase, height, shift along Z, altitude of the crest line.
  data: Float32Array<ArrayBuffer>;
  update(settings: CrestSettings): void;
}

// Highest point of each row, in wave heights.
function crestLine({ rows, columns, data }: ProfileTable): number[] {
  return Array.from({ length: rows }, (_, row) => {
    let top = -Infinity;
    for (let c = 0; c < columns; c++) top = Math.max(top, data[(row * columns + c) * 4 + 1]);
    return top;
  });
}

export function createCrestMap(profile: ProfileTable): CrestMap {
  const noise = createNoise(21);
  const tops = crestLine(profile);
  const data = new Float32Array(CREST.samples * CREST.channels);
  const step = (CREST.max - CREST.min) / (CREST.samples - 1);

  return {
    data,
    update({ height, mouth, tube, wall, bowl, offset, travel }) {
      const end = -mouth - tube;
      // prettier-ignore
      const curve = monotoneCurve(
        [
          end - 112, end - 62, end - 27, end - 9.5, end - 5, end - 1.5, -mouth - 1.8, -mouth,
          -mouth / 2, 0, 3.4 * wall, 11 * wall, 29 * wall, 62 * wall, 150 * wall,
        ],
        [
          PHASE.flat, PHASE.spent, PHASE.bore, PHASE.collapsed, PHASE.closing, 7.42, PHASE.barrel,
          PHASE.landing, 4.5, PHASE.feathering, 2.72, PHASE.steep, PHASE.shoulder, 0.34,
          PHASE.swell,
        ],
      );
      for (let i = 0; i < CREST.samples; i++) {
        const u = CREST.min + i * step;
        const water = u + travel;
        const phase = curve(u - offset);
        const ragged = smoothstep(2.4, 3.6, phase) * (1 - smoothstep(6.2, 7.4, phase));
        const lump =
          ragged > 0
            ? noise.noise2(water / 5.5, 3.7) * 0.3 + noise.noise2(water / 1.9, 9.1) * 0.12
            : 0;
        const o = i * CREST.channels;
        data[o] = clamp(phase + ragged * lump, 0, PHASE.flat);
        data[o + 1] =
          height *
          (1 + 0.05 * noise.noise2(water / 23, 0.5)) *
          (1 - 0.35 * smoothstep(50 * wall, 150 * wall, u));
        data[o + 2] = -bowl * smoothstep(-10, 110, u) + noise.noise2(water / 31, 5.5) * 0.35;
        data[o + 3] = data[o + 1] * tops[Math.round(data[o] * PROFILE.rowsPerPhase)];
      }
    },
  };
}

// Linear read of one channel.
export function sampleCrest(data: Float32Array, u: number, channel: number): number {
  const x = clamp((u - CREST.min) / (CREST.max - CREST.min), 0, 1) * (CREST.samples - 1.001);
  const i = Math.floor(x);
  const o = i * CREST.channels + channel;
  return data[o] + (data[o + CREST.channels] - data[o]) * (x - i);
}
