import { createRandom, randomBetween } from '@src/core/random';

export interface PalmSpot {
  // Meters from the center of the islet.
  x: number;
  z: number;
  // Direction of the lean, from +X toward -Z.
  yaw: number;
  scale: number;
}

export interface Motu {
  x: number;
  z: number;
  // Half extents of the sand above water, along the coast and across it.
  length: number;
  depth: number;
  hut: boolean;
  palms: PalmSpot[];
}

// Landmark x, z, half length, number of palms.
const SPOTS: readonly (readonly [number, number, number, number])[] = [
  [118, -106, 25, 9],
  [612, -166, 15, 4],
  [905, -130, 21, 6],
  [1328, -182, 32, 10],
  [1640, -116, 11, 2],
  [2088, -152, 24, 7],
  [2425, -188, 18, 5],
  [2790, -121, 22, 7],
  [3238, -172, 13, 3],
  [3560, -114, 24, 8],
  [3978, -146, 17, 4],
  [4356, -186, 30, 9],
  [4702, -126, 14, 3],
  [5010, -178, 22, 6],
];

// Small sand islets between the wave and the shore: they give the ride its parallax.
export function motuLayout(): Motu[] {
  const random = createRandom(5150);
  return SPOTS.map(([x, z, length, count], index) => {
    const depth = length * randomBetween(random, 0.46, 0.6);
    const palms = Array.from({ length: count }, (_, i): PalmSpot => {
      const angle = i * 2.39996 + random();
      const spread = 0.12 + 0.5 * Math.sqrt(i / count);
      return {
        x: Math.cos(angle) * spread * length,
        z: Math.sin(angle) * spread * depth,
        // Coconut palms lean outward, toward the light, and a little with the trade wind.
        yaw: Math.atan2(-Math.sin(angle) - 0.25, Math.cos(angle) + 0.35) + 0.7 * (random() - 0.5),
        scale: randomBetween(random, 0.68, 0.95) + (i % 4 === 0 ? 0.32 : 0),
      };
    });
    return { x, z, length, depth, hut: index === 3 || index === 9, palms };
  });
}
