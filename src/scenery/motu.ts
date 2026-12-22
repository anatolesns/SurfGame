import { Color } from 'three';
import { smoothstep } from '@src/core/math';
import type { Noise } from '@src/core/noise';
import { type Random, randomBetween } from '@src/core/random';
import { addBungalow, placeAt } from './huts';
import { addClump, addLump } from './lumps';
import type { MeshBuilder } from './meshBuilder';
import type { Motu } from './motuLayout';
import type { Light } from './nightLights';

// Rings of the islet from the sea bed to the middle: [share of the radius, altitude].
const RINGS: readonly (readonly [number, number])[] = [
  [1.5, -3.2],
  [1.16, -0.9],
  [1, 0],
  [0.92, 0.5],
  [0.76, 1.05],
  [0.45, 1.5],
  [0, 1.7],
];

const WET_SAND = new Color(0xc9a878);
const DRY_SAND = new Color(0xf0deb6);
const GRASS = new Color(0x86a548);

// Sand, bushes and boulders of an islet, and its hut if it has one.
export function addMotu(mesh: MeshBuilder, motu: Motu, noise: Noise, random: Random): Light[] {
  const { x, z, length, depth } = motu;
  mesh.anchor = x;
  const outline = (angle: number) =>
    1 + 0.2 * noise.noise3(Math.cos(angle) * 1.3, Math.sin(angle) * 1.3, x * 0.37);
  mesh.surface(
    RINGS.length,
    22,
    (vertex, row, column) => {
      const [share, altitude] = RINGS[row];
      const angle = (column / 22) * 2 * Math.PI;
      const radius = share * outline(angle);
      vertex.position.set(
        x + Math.cos(angle) * radius * length,
        altitude,
        z - Math.sin(angle) * radius * depth,
      );
      vertex.color
        .copy(WET_SAND)
        .lerp(DRY_SAND, smoothstep(0.1, 0.6, altitude))
        .lerp(GRASS, 0.75 * smoothstep(1.1, 1.6, altitude + 0.3 * noise.noise2(angle * 2, x)));
    },
    { closed: true },
  );

  const bushes = Math.round(length * 0.6);
  for (let i = 0; i < bushes; i++) {
    const angle = random() * 2 * Math.PI;
    const spread = 0.62 * Math.sqrt(random());
    const size = randomBetween(random, 1.2, 2.9);
    addClump(
      mesh,
      {
        center: [
          x + Math.cos(angle) * spread * length,
          1.1 - 0.12 * size,
          z + Math.sin(angle) * spread * depth,
        ],
        size,
        rows: 4,
        foot: new Color(0x3c5f2e),
        top: new Color(0xa4c556).lerp(new Color(0x5fa044), random()),
      },
      random,
    );
  }
  // Dark boulders at one end break the sand line.
  const end = random() < 0.5 ? -1 : 1;
  for (let i = 0; i < 3; i++) {
    const size = randomBetween(random, 0.7, 1.9);
    addLump(
      mesh,
      {
        center: [
          x + end * length * randomBetween(random, 0.82, 1.08),
          -0.5,
          z + depth * randomBetween(random, -0.45, 0.5),
        ],
        size: [size * 1.3, size, size],
        rows: 4,
        columns: 6,
        roughness: 0.7,
        foot: new Color(0x3b3330),
        top: new Color(0x85756a),
        leafy: 0,
      },
      random,
    );
  }
  if (!motu.hut) return [];
  placeAt(mesh, x - length * 0.3, -0.7, z + depth * 0.25, -0.35, 0.8);
  addBungalow(mesh, random);
  mesh.transform.identity();
  return [{ x: x - length * 0.3, y: 2.4, z: z + depth * 0.25 + 2, size: 5, anchor: x }];
}
