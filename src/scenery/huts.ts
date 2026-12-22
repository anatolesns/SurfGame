import { Color, Quaternion, Vector3 } from 'three';
import type { Random } from '@src/core/random';
import type { MeshBuilder } from './meshBuilder';

const DECK = new Color(0xb9966c);
const POST = new Color(0x5e4838);
const LAMP = new Color(0xffd9a0);

const UP = new Vector3(0, 1, 0);

export function placeAt(
  mesh: MeshBuilder,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale = 1,
): void {
  mesh.transform.compose(
    new Vector3(x, y, z),
    new Quaternion().setFromAxisAngle(UP, yaw),
    new Vector3(scale, scale, scale),
  );
}

// Steep roof in two slopes, flared at the eaves like a pandanus thatch.
function addThatch(
  mesh: MeshBuilder,
  halfWidth: number,
  halfDepth: number,
  eave: number,
  top: number,
  ridge: number,
  color: Color,
): void {
  const knee = eave + (top - eave) * 0.3;
  const light = color.clone().multiplyScalar(1.12);
  type Ring = readonly [number, number, number];
  const rings: readonly Ring[] = [
    [halfWidth, halfDepth, eave],
    [halfWidth * 0.68, halfDepth * 0.62, knee],
    [ridge, 0.05, top],
  ];
  for (let i = 0; i < 2; i++) {
    const [w0, d0, y0] = rings[i];
    const [w1, d1, y1] = rings[i + 1];
    const tint = i === 0 ? color : light;
    mesh.facet(
      [
        [-w0, y0, d0],
        [w0, y0, d0],
        [w1, y1, d1],
        [-w1, y1, d1],
      ],
      tint,
    );
    mesh.facet(
      [
        [w0, y0, -d0],
        [-w0, y0, -d0],
        [-w1, y1, -d1],
        [w1, y1, -d1],
      ],
      tint,
    );
    mesh.facet(
      [
        [w0, y0, d0],
        [w0, y0, -d0],
        [w1, y1, -d1],
        [w1, y1, d1],
      ],
      tint,
    );
    mesh.facet(
      [
        [-w0, y0, -d0],
        [-w0, y0, d0],
        [-w1, y1, d1],
        [-w1, y1, -d1],
      ],
      tint,
    );
  }
}

// Overwater bungalow, its terrace toward +Z.
export function addBungalow(mesh: MeshBuilder, random: Random): void {
  const thatch = new Color(0xa98a5e).lerp(new Color(0x8d7c68), random());
  for (const x of [-4.1, 0, 4.1]) {
    for (const z of [-3.6, 4.4]) mesh.box([0.34, 5, 0.34], [x, -2.8, z], POST);
  }
  mesh.box([9.6, 0.35, 10], [0, 2.1, 0.6], DECK);
  mesh.box([6.8, 2.5, 6], [0, 2.4, -1], new Color(0x9a7350));
  mesh.facet(
    [
      [-2.2, 2.7, 2.06],
      [2.2, 2.7, 2.06],
      [2.2, 4.6, 2.06],
      [-2.2, 4.6, 2.06],
    ],
    LAMP,
    1,
  );
  mesh.facet(
    [
      [-3.46, 3.1, -2.4],
      [-3.46, 3.1, 0.6],
      [-3.46, 4.5, 0.6],
      [-3.46, 4.5, -2.4],
    ],
    LAMP,
    0.9,
  );
  mesh.facet(
    [
      [3.46, 3.1, 0.6],
      [3.46, 3.1, -2.4],
      [3.46, 4.5, -2.4],
      [3.46, 4.5, 0.6],
    ],
    LAMP,
    0.9,
  );
  addThatch(mesh, 5.2, 5, 4.4, 10.2, 1.3, thatch);
}

// Plank walk on posts between two points of the lagoon.
export function addPontoon(
  mesh: MeshBuilder,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): void {
  const length = Math.hypot(bx - ax, bz - az);
  placeAt(mesh, ax, 0, az, Math.atan2(az - bz, bx - ax));
  mesh.box([length, 0.3, 2.4], [length / 2, 1.9, 0], DECK);
  for (let s = 0; s <= length; s += 9) {
    mesh.box([0.3, 4.4, 0.3], [s, -2.6, 1], POST);
    mesh.box([0.3, 4.4, 0.3], [s, -2.6, -1], POST);
  }
}

export function addHouse(mesh: MeshBuilder, random: Random): void {
  const walls = new Color(random() < 0.5 ? 0xf4ead6 : 0xe8d2b0);
  const roofs = [0xb5412e, 0xc7573a, 0x4f7f78, 0xa98a5e];
  const roof = new Color(roofs[Math.floor(random() * roofs.length)]);
  mesh.box([10, 4.4, 7], [0, -1, 0], walls);
  mesh.facet(
    [
      [-3.6, 1, 3.55],
      [-0.8, 1, 3.55],
      [-0.8, 2.7, 3.55],
      [-3.6, 2.7, 3.55],
    ],
    LAMP,
    1,
  );
  mesh.facet(
    [
      [1.2, 1, 3.55],
      [3.8, 1, 3.55],
      [3.8, 2.7, 3.55],
      [1.2, 2.7, 3.55],
    ],
    LAMP,
    0.8,
  );
  mesh.facet(
    [
      [-5.05, 1, -1.6],
      [-5.05, 1, 1.6],
      [-5.05, 2.7, 1.6],
      [-5.05, 2.7, -1.6],
    ],
    LAMP,
    0.9,
  );
  addThatch(mesh, 6.2, 4.9, 3.2, 6.6, 3.4, roof);
}
