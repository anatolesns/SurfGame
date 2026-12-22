import { describe, expect, it } from 'vitest';
import { createBoardGeometry } from '@src/surfer/board/boardMesh';
import { createFigureGeometry } from '@src/surfer/figureGeometry';
import { maeva } from '@src/surfer/look/maeva';
import { teiki } from '@src/surfer/look/teiki';
import { bindPose, BONE_COUNT } from '@src/surfer/skeleton';

const board = createBoardGeometry();

describe.each([
  { name: 'teiki', design: teiki },
  { name: 'maeva', design: maeva },
])('mesh of $name', ({ design }) => {
  const figure = createFigureGeometry(design, bindPose(design.proportions));
  const meshes = [...Object.values(figure), board];
  const skinned = Object.values(figure);

  it('holds finite values only', () => {
    for (const geometry of meshes) {
      for (const name of Object.keys(geometry.attributes)) {
        expect(geometry.getAttribute(name).array.every(Number.isFinite)).toBe(true);
      }
    }
  });

  // A null normal turns into an undefined pixel, which the bloom spreads over the picture.
  it('has a unit normal on every vertex', () => {
    for (const geometry of meshes) {
      const { array } = geometry.getAttribute('normal');
      for (let i = 0; i < array.length; i += 3) {
        expect(Math.hypot(array[i], array[i + 1], array[i + 2])).toBeCloseTo(1, 4);
      }
    }
  });

  it('shares each vertex between existing bones, for a total weight of 1', () => {
    for (const geometry of skinned) {
      const { array: weights } = geometry.getAttribute('skinWeight');
      for (let i = 0; i < weights.length; i += 4) {
        expect(weights[i] + weights[i + 1] + weights[i + 2] + weights[i + 3]).toBeCloseTo(1, 4);
      }
      expect(Math.max(...geometry.getAttribute('skinIndex').array)).toBeLessThan(BONE_COUNT);
    }
  });

  it('has no collapsed triangle', () => {
    for (const geometry of meshes) {
      const { array } = geometry.getAttribute('position');
      const { array: indices } = geometry.getIndex() ?? { array: [] };
      const at = (corner: number, axis: number) => array[indices[corner] * 3 + axis];
      for (let i = 0; i < indices.length; i += 3) {
        const [ux, uy, uz] = [0, 1, 2].map((axis) => at(i + 1, axis) - at(i, axis));
        const [vx, vy, vz] = [0, 1, 2].map((axis) => at(i + 2, axis) - at(i, axis));
        const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
        expect(area).toBeGreaterThan(1e-10);
      }
    }
  });

  it('fits the budget of 30 000 triangles with the board', () => {
    const count = meshes.reduce((sum, geometry) => sum + (geometry.getIndex()?.count ?? 0) / 3, 0);
    expect(count).toBeLessThan(30000);
  });
});
