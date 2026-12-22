import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { createRandom, randomBetween } from '@src/core/random';
import { COAST_PERIOD, coastBump, coastline } from './coast';
import { createCoastNoise } from './coastNoise';
import type { Plant } from './flora';
import type { Motu } from './motuLayout';
import { plainWidth, type Relief } from './relief';

export type HorizonAt = (x: number, z: number) => readonly [number, number];

// Share of the shore covered by trees: thick on the palm point, open around the village.
function density(x: number): number {
  return 0.78 + 0.3 * coastBump(x, 2480, 330) - 0.35 * coastBump(x, 430, 300);
}

// Palms along the beach, and round trees between them and the first slopes.
export function plantShore(
  relief: Relief,
  horizonAt: HorizonAt,
): { palms: Plant[]; trees: Plant[] } {
  const random = createRandom(2024);
  const noise = createCoastNoise(66);
  const palms: Plant[] = [];
  const trees: Plant[] = [];
  const place = new Vector3();
  const turn = new Quaternion();
  const scale = new Vector3();
  const euler = new Euler();
  const plant = (list: Plant[], x: number, inland: number, color: Color) => {
    const z = coastline(x) - inland;
    const ground = relief.heightAt(x, z);
    if (ground > 20) return;
    place.set(x, ground - 0.6, z);
    turn.setFromEuler(euler);
    list.push({
      matrix: new Matrix4().compose(place, turn, scale),
      color,
      horizon: horizonAt(x, z),
      rank: 0.92 * random(),
    });
  };
  const addPalm = (x: number, inland: number, size: number) => {
    // Palms near the water lean toward it.
    euler.set(
      0,
      -Math.PI / 2 + randomBetween(random, -1.3, 1.3),
      randomBetween(random, -0.12, 0.05),
    );
    scale.setScalar(size);
    plant(palms, x, inland, new Color().setHSL(0.2 + 0.06 * random(), 0.25, 0.86 + 0.1 * random()));
  };
  const addTree = (x: number, inland: number, size: number) => {
    euler.set(0, random() * 6.3, 0);
    scale.set(size, size * randomBetween(random, 0.85, 1.35), size);
    const color = new Color(0x2f7f38).lerp(new Color(0x93bb48), Math.pow(random(), 1.4));
    plant(trees, x, inland, color);
  };

  for (let base = 0; base < COAST_PERIOD; base += 8.5) {
    const x = base + 8.5 * random();
    const width = plainWidth(x);
    if (width < 30) continue;
    const cover = density(x) + 0.55 * noise.at(x, 0, 90);
    const depth = Math.min(1, width / 120);
    if (random() < cover * 0.9)
      addPalm(x, randomBetween(random, 17, 34), randomBetween(random, 0.7, 1.15));
    if (random() < cover * 1.3)
      addTree(x, randomBetween(random, 32, 50) * depth, randomBetween(random, 6, 11));
    if (random() < cover * 0.65)
      addPalm(x, randomBetween(random, 45, 95) * depth, randomBetween(random, 1.05, 1.5));
    if (random() < cover)
      addTree(x, randomBetween(random, 60, 130) * depth, randomBetween(random, 9, 15));
  }
  return { palms, trees };
}

export function plantMotus(motus: readonly Motu[]): Plant[] {
  const up = new Vector3(0, 1, 0);
  return motus.flatMap((motu) =>
    motu.palms.map((spot): Plant => ({
      matrix: new Matrix4().compose(
        new Vector3(motu.x + spot.x, 1.1, motu.z + spot.z),
        new Quaternion().setFromAxisAngle(up, spot.yaw),
        new Vector3().setScalar(spot.scale),
      ),
      color: new Color(1, 1, 1),
      horizon: [0, 0],
      rank: 0,
    })),
  );
}
