import { type BufferGeometry, Color } from 'three';
import { lerp } from '@src/core/math';
import { createRandom, type Random } from '@src/core/random';
import { createMeshBuilder, type MeshBuilder } from './meshBuilder';

interface Lump {
  center: readonly [number, number, number];
  // Half extents and height.
  size: readonly [number, number, number];
  rows: number;
  columns: number;
  roughness: number;
  foot: Color;
  top: Color;
  leafy: number;
}

// Rounded mass standing on the ground: a tree, a bush or a boulder.
export function addLump(mesh: MeshBuilder, lump: Lump, random: Random): void {
  const { center, size, rows, columns, roughness, foot, top, leafy } = lump;
  const bumps = Float32Array.from(
    { length: rows * columns },
    () => 1 + roughness * (random() - 0.5),
  );
  mesh.surface(
    rows,
    columns,
    (vertex, row, column) => {
      const t = row / (rows - 1);
      const tilt = lerp(-0.35, Math.PI / 2, t);
      const angle = ((column + 0.5 * (row % 2)) / columns) * 2 * Math.PI;
      const bump = row === rows - 1 ? 1 : bumps[row * columns + column];
      const radius = Math.cos(tilt) * bump;
      vertex.position.set(
        center[0] + Math.cos(angle) * radius * size[0],
        center[1] + (0.34 + 0.66 * Math.sin(tilt) * bump) * size[1],
        center[2] - Math.sin(angle) * radius * size[2],
      );
      vertex.color.copy(foot).lerp(top, t);
      vertex.leafy = leafy;
      vertex.sheer = leafy * 0.5;
      vertex.sway = leafy * 0.15 * t;
    },
    { closed: true },
  );
}

interface Clump {
  center: readonly [number, number, number];
  size: number;
  // Rings of each lobe, from 3 when it is only seen from afar.
  rows: number;
  foot: Color;
  top: Color;
}

const LOBES: readonly (readonly [number, number, number, number])[] = [
  [0, 0.12, 0, 0.62],
  [0.5, 0, 0.12, 0.46],
  [-0.46, 0.02, -0.1, 0.42],
];

// Tree or bush made of three leafy lobes.
export function addClump(
  mesh: MeshBuilder,
  { center, size, rows, foot, top }: Clump,
  random: Random,
): void {
  const turn = random() * 6.3;
  for (const [x, y, z, share] of LOBES) {
    const radius = share * size;
    addLump(
      mesh,
      {
        center: [
          center[0] + (x * Math.cos(turn) - z * Math.sin(turn)) * size,
          center[1] + y * size,
          center[2] + (x * Math.sin(turn) + z * Math.cos(turn)) * size,
        ],
        size: [radius, radius * 1.42, radius],
        rows,
        columns: 5,
        roughness: 0.5,
        foot,
        top,
        leafy: 1,
      },
      random,
    );
  }
}

// Tree of the shore, one unit high, scaled and tinted per instance.
export function shoreTree(): BufferGeometry {
  const mesh = createMeshBuilder();
  addClump(
    mesh,
    {
      center: [0, 0, 0],
      size: 1,
      rows: 3,
      foot: new Color(0x5c6b5a),
      top: new Color(0xffffff),
    },
    createRandom(8),
  );
  return mesh.build();
}
