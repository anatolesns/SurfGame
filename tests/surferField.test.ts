import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createRandom } from '@src/core/random';
import {
  blendVolumes,
  carve,
  cone,
  ellipsoid,
  fieldNormal,
  smoothMin,
  type Volume,
} from '@src/surfer/body/field';
import { exitDistance, surfaceNets } from '@src/surfer/body/surface';

const upright = new Quaternion();
const RADIUS = 0.1;
const ball = blendVolumes([ellipsoid(new Vector3(), upright, [RADIUS, RADIUS, RADIUS], 0.02)]);

describe('implicit volumes', () => {
  it('are negative inside, positive outside, in meters near the surface', () => {
    expect(ball(0, 0, 0)).toBeLessThan(0);
    expect(ball(RADIUS, 0, 0)).toBeCloseTo(0, 6);
    expect(ball(0, RADIUS + 0.01, 0)).toBeCloseTo(0.01, 4);
  });

  it('can be carved out of each other', () => {
    const bitten = blendVolumes([
      ellipsoid(new Vector3(), upright, [RADIUS, RADIUS, RADIUS], 0.02),
      carve(ellipsoid(new Vector3(RADIUS, 0, 0), upright, [0.04, 0.04, 0.04], 0.01)),
    ]);
    expect(bitten(0.08, 0, 0)).toBeGreaterThan(0);
    expect(bitten(-0.08, 0, 0)).toBeLessThan(0);
  });

  it('give the same shape with and without the lists of close volumes', () => {
    const random = createRandom(5);
    const place = () =>
      new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.8);
    const volumes: Volume[] = Array.from({ length: 24 }, (_, i) => {
      const from = place();
      const to = from.clone().add(place().multiplyScalar(0.4));
      const volume = cone(from, to, 0.03 + 0.05 * random(), 0.04, 0.03);
      return i % 7 === 6 ? carve(volume) : volume;
    });
    const quick = blendVolumes(volumes);
    for (let i = 0; i < 3000; i++) {
      const { x, y, z } = place();
      const plain = volumes.reduce((result, { blend, carve: cut, distance }) => {
        const value = distance(x, y, z);
        return cut ? -smoothMin(-result, value, blend) : smoothMin(result, value, blend);
      }, 1);
      expect(quick(x, y, z)).toBeCloseTo(plain, 5);
    }
  });

  it('always have a unit normal, even where the field is flat', () => {
    const normal = new Vector3();
    expect(fieldNormal(ball, 0, 0, 0, normal).length()).toBeCloseTo(1, 6);
    expect(fieldNormal(() => 1, 3, 2, 1, normal).length()).toBeCloseTo(1, 6);
    expect(fieldNormal(ball, 0, 0, RADIUS, normal).z).toBeCloseTo(1, 4);
  });
});

describe('surface extraction', () => {
  const { positions, indices } = surfaceNets(ball, {
    frame: { position: new Vector3(), rotation: upright },
    min: [-0.13, -0.13, -0.13],
    max: [0.13, 0.13, 0.13],
    cell: [0.02, 0.02, 0.02],
  });
  const vertex = (index: number) => new Vector3().fromArray(positions, index * 3);

  it('puts every vertex on the surface', () => {
    for (let i = 0; i < positions.length / 3; i++) {
      expect(vertex(i).length()).toBeCloseTo(RADIUS, 4);
    }
  });

  it('makes a closed mesh that faces outward', () => {
    const edges = new Set<string>();
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = indices.slice(i, i + 3);
      edges.add(`${a} ${b}`).add(`${b} ${c}`).add(`${c} ${a}`);
      const facing = vertex(b)
        .sub(vertex(a))
        .cross(vertex(c).sub(vertex(a)));
      expect(facing.dot(vertex(a))).toBeGreaterThan(0);
    }
    expect(edges.size).toBe(indices.length);
    for (const edge of edges) expect(edges.has(edge.split(' ').reverse().join(' '))).toBe(true);
  });

  it('finds where a ray leaves the body', () => {
    const along = new Vector3(1, 2, -1).normalize();
    expect(exitDistance(ball, new Vector3(), along)).toBeCloseTo(RADIUS, 4);
  });
});
