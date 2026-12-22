import { Color, Quaternion, Vector3 } from 'three';
import { lerp, smoothstep } from '@src/core/math';
import type { Noise } from '@src/core/noise';
import { coastline } from './coast';
import type { MeshBuilder } from './meshBuilder';
import type { Relief } from './relief';
import type { Light } from './nightLights';

const PLASTER = new Color(0xfaf3e4);
const RED = new Color(0xc23f2c);
const GLASS = new Color(0xffe2b0);

function standOn(mesh: MeshBuilder, relief: Relief, x: number, z: number, yaw: number): number {
  const ground = relief.heightAt(x, z);
  mesh.anchor = x;
  mesh.transform.compose(
    new Vector3(x, ground, z),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw),
    new Vector3(1, 1, 1),
  );
  return ground;
}

// White chapel with a red roof and a bell tower, facing the lagoon.
export function addChapel(mesh: MeshBuilder, relief: Relief, x: number): Light[] {
  const z = coastline(x) - 30;
  const ground = standOn(mesh, relief, x, z, -0.55);
  mesh.box([9, 8, 17], [0, -1, -4], PLASTER);
  mesh.facet(
    [
      [-5.4, 6.6, 5],
      [0, 12, 5],
      [0, 12, -13],
      [-5.4, 6.6, -13],
    ],
    RED,
  );
  mesh.facet(
    [
      [0, 12, 5],
      [5.4, 6.6, 5],
      [5.4, 6.6, -13],
      [0, 12, -13],
    ],
    RED,
  );
  mesh.facet(
    [
      [-4.5, 7, 4.5],
      [4.5, 7, 4.5],
      [0, 11.5, 4.5],
    ],
    PLASTER,
  );
  mesh.box([4.4, 16.5, 4.4], [0, -1, 6.4], PLASTER);
  mesh.box([5, 0.5, 5], [0, 11.6, 6.4], RED);
  for (const [w0, y0, w1, y1] of [
    [3, 15.4, 1.5, 18],
    [1.5, 18, 0.05, 22.5],
  ]) {
    const zc = 6.4;
    mesh.facet(
      [
        [-w0, y0, zc + w0],
        [w0, y0, zc + w0],
        [w1, y1, zc + w1],
        [-w1, y1, zc + w1],
      ],
      RED,
    );
    mesh.facet(
      [
        [w0, y0, zc - w0],
        [-w0, y0, zc - w0],
        [-w1, y1, zc - w1],
        [w1, y1, zc - w1],
      ],
      RED,
    );
    mesh.facet(
      [
        [w0, y0, zc + w0],
        [w0, y0, zc - w0],
        [w1, y1, zc - w1],
        [w1, y1, zc + w1],
      ],
      RED,
    );
    mesh.facet(
      [
        [-w0, y0, zc - w0],
        [-w0, y0, zc + w0],
        [-w1, y1, zc + w1],
        [-w1, y1, zc - w1],
      ],
      RED,
    );
  }
  // Door, belfry and side windows.
  mesh.facet(
    [
      [-1, 0.3, 8.65],
      [1, 0.3, 8.65],
      [1, 3.6, 8.65],
      [-1, 3.6, 8.65],
    ],
    GLASS,
    1,
  );
  mesh.facet(
    [
      [-0.9, 12.6, 8.65],
      [0.9, 12.6, 8.65],
      [0.9, 14.8, 8.65],
      [-0.9, 14.8, 8.65],
    ],
    GLASS,
    0.8,
  );
  for (const wz of [1, -3.4, -7.8]) {
    mesh.facet(
      [
        [-4.56, 2, wz - 0.8],
        [-4.56, 2, wz + 0.8],
        [-4.56, 5, wz + 0.8],
        [-4.56, 5, wz - 0.8],
      ],
      GLASS,
      1,
    );
  }
  mesh.transform.identity();
  return [
    { x: x - 4, y: ground + 3.4, z: z + 6, size: 8, anchor: x },
    { x: x - 3, y: ground + 13.6, z: z + 7, size: 5, anchor: x },
  ];
}

// Lighthouse, 19 m tall. Returns the position of its lamp.
export function addLighthouse(mesh: MeshBuilder, relief: Relief, x: number, z: number): Vector3 {
  const ground = standOn(mesh, relief, x, z, 0);
  const rings: readonly (readonly [number, number, Color, number])[] = [
    [3.1, -3, PLASTER, 0],
    [2.7, 4.6, PLASTER, 0],
    [2.7, 4.6, RED, 0],
    [2.45, 8.6, RED, 0],
    [2.45, 8.6, PLASTER, 0],
    [2.1, 13.4, PLASTER, 0],
    [2.9, 13.7, RED, 0],
    [2.9, 14.4, RED, 0],
    [1.45, 14.4, GLASS, 1],
    [1.45, 16.8, GLASS, 1],
    [2.1, 16.8, RED, 0],
    [0.05, 19.4, RED, 0],
  ];
  mesh.surface(
    rings.length,
    12,
    (vertex, row, column) => {
      const [radius, y, color, glow] = rings[row];
      const angle = (column / 12) * 2 * Math.PI;
      vertex.position.set(Math.cos(angle) * radius, y, -Math.sin(angle) * radius);
      vertex.color.copy(color);
      vertex.glow = glow;
    },
    { closed: true },
  );
  mesh.box([7, 5, 6], [-6.5, -1.4, 1], PLASTER);
  mesh.facet(
    [
      [-10.4, 3.4, 4.5],
      [-2.6, 3.4, 4.5],
      [-2.6, 5.6, 1],
      [-10.4, 5.6, 1],
    ],
    RED,
  );
  mesh.facet(
    [
      [-2.6, 3.4, -2.5],
      [-10.4, 3.4, -2.5],
      [-10.4, 5.6, 1],
      [-2.6, 5.6, 1],
    ],
    RED,
  );
  mesh.transform.identity();
  return new Vector3(x, ground + 15.6, z);
}

interface SeaRock {
  // Points of the axis: x, y, z, radius.
  path: readonly (readonly [number, number, number, number])[];
  rows: number;
  columns: number;
}

const ROCK_LOW = new Color(0x4d3f38);
const ROCK_HIGH = new Color(0x9c7f66);
const TURF = new Color(0x6f9a42);

function addSeaRock(mesh: MeshBuilder, { path, rows, columns }: SeaRock, noise: Noise): void {
  const axis = new Vector3();
  const ahead = new Vector3();
  const side = new Vector3();
  const front = new Vector3();
  const pathAt = (t: number, target: Vector3): number => {
    const k = Math.min(path.length - 1.001, Math.max(0, t) * (path.length - 1));
    const i = Math.floor(k);
    const f = k - i;
    const s = f * f * (3 - 2 * f);
    const a = path[i];
    const b = path[i + 1];
    target.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f));
    return lerp(a[3], b[3], s);
  };
  mesh.surface(
    rows,
    columns,
    (vertex, row, column) => {
      const t = row / (rows - 1);
      const radius = pathAt(t, axis);
      pathAt(t + 0.04, ahead);
      const low = new Vector3();
      pathAt(t - 0.04, low);
      ahead.sub(low).normalize();
      side.set(1, 0, 0).addScaledVector(ahead, -ahead.x).normalize();
      front.crossVectors(side, ahead);
      const angle = (column / columns) * 2 * Math.PI;
      const lean = Math.cos(angle);
      const turn = -Math.sin(angle);
      const px = axis.x * 0.07 + lean * 1.4;
      const pz = axis.z * 0.07 + turn * 1.4;
      // Ribs run from top to bottom, broken by a few ledges.
      const rib = (column % 2 === 0 ? 0.13 : -0.13) + 0.3 * noise.noise2(column * 1.9, path[0][0]);
      const rough =
        1 +
        rib * smoothstep(1.02, 0.75, t) +
        0.3 * noise.noise3(px, axis.y * 0.05, pz) +
        0.12 * noise.noise2(axis.y * 0.31, path[0][0]);
      vertex.position
        .copy(axis)
        .addScaledVector(side, lean * radius * rough)
        .addScaledVector(front, -turn * radius * rough);
      const facingUp = side.y * lean - front.y * turn + (row > rows - 3 ? 0.6 : 0);
      const turf = smoothstep(0.35, 0.75, facingUp) * smoothstep(12, 20, axis.y);
      vertex.color
        .copy(ROCK_LOW)
        .lerp(ROCK_HIGH, smoothstep(2, 26, vertex.position.y + 9 * noise.noise2(px * 2, pz * 2)))
        .lerp(TURF, turf);
      vertex.leafy = 2 * turf - 1;
    },
    { closed: true },
  );
}

// Natural arch and two stacks at the foot of the cathedral cliffs.
export function addSeaRocks(mesh: MeshBuilder, noise: Noise): void {
  mesh.anchor = 3230;
  addSeaRock(
    mesh,
    {
      rows: 23,
      columns: 10,
      path: [
        [3238, -7, -258, 14],
        [3239, 4, -260, 9.5],
        [3242, 18, -263, 8],
        [3247, 32, -269, 9.5],
        [3257, 38, -283, 9],
        [3270, 38, -299, 10],
        [3281, 31, -314, 11.5],
        [3287, 16, -322, 13],
        [3290, 2, -326, 16],
        [3291, -8, -328, 19],
      ],
    },
    noise,
  );
  // Buttress between the arch and the cliff.
  addSeaRock(
    mesh,
    {
      rows: 7,
      columns: 8,
      path: [
        [3281, 32, -314, 6],
        [3286, 29, -330, 14],
        [3296, 30, -356, 18],
        [3304, 30, -384, 20],
      ],
    },
    noise,
  );
  addSeaRock(
    mesh,
    {
      rows: 17,
      columns: 12,
      path: [
        [3196, -7, -236, 15],
        [3196, 1, -236, 11],
        [3196, 10, -237, 10.5],
        [3197, 22, -238, 9],
        [3200, 33, -240, 7],
        [3203, 43, -242, 4.6],
        [3205, 51, -243, 2.2],
        [3206, 55, -244, 0.3],
      ],
    },
    noise,
  );
  addSeaRock(
    mesh,
    {
      rows: 11,
      columns: 10,
      path: [
        [3176, -6, -211, 11],
        [3176, 1, -211, 8],
        [3176, 9, -212, 6.5],
        [3178, 17, -213, 4],
        [3179, 23, -214, 1.8],
        [3180, 26, -214, 0.3],
      ],
    },
    noise,
  );
}
