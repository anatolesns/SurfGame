import type { BufferGeometry } from 'three';
import { addCloudCap, addMistBank, type Ground } from './mist';
import { createVeilBuilder } from './veils';
import { addWaterfall } from './waterfall';

// Waterfalls, mist in three valleys and the cap of cloud of the twin peaks.
export function buildCoastVeils(ground: Ground): BufferGeometry {
  const veils = createVeilBuilder();
  addWaterfall(veils, ground, { spring: [1612, -916], top: 455, foot: 205, width: 8 });
  addWaterfall(veils, ground, { spring: [2044, -700], top: 300, foot: 130, width: 4.5 });
  addWaterfall(veils, ground, { spring: [3152, -532], top: 300, foot: 106, width: 7 });
  addWaterfall(veils, ground, { spring: [3032, -580], top: 230, foot: 70, width: 4 });
  addMistBank(veils, ground, {
    from: [1700, -760],
    to: [2080, -800],
    low: 120,
    high: 300,
    density: 0.75,
  });
  addMistBank(veils, ground, {
    from: [2380, -760],
    to: [2960, -800],
    low: 40,
    high: 210,
    density: 0.8,
  });
  addMistBank(veils, ground, {
    from: [3380, -700],
    to: [3900, -760],
    low: 60,
    high: 240,
    density: 0.7,
  });
  addCloudCap(veils, [2160, 600, -925]);
  return veils.build();
}
