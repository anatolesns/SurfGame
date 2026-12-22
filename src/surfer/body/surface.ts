import { Vector3 } from 'three';
import { type Field, fieldNormal, type Frame, type Triple } from './field';

export interface Surface {
  positions: number[];
  normals: number[];
  indices: number[];
}

type Region = (point: Vector3) => boolean;

export interface GridOptions {
  // Box and cell sizes in the axes of this frame.
  frame: Frame;
  min: Triple;
  max: Triple;
  cell: Triple;
  keep?: Region;
}

const point = new Vector3();
const normal = new Vector3();

// Spreads the vertices evenly, then puts them back on the skin. The rim of an open surface stays.
function relax(field: Field, quads: readonly number[], positions: number[]): number[] {
  const after = new Float64Array(positions.length);
  const before = new Float64Array(positions.length);
  const count = new Uint8Array(positions.length / 3);
  for (let i = 0; i < quads.length; i += 4) {
    for (let corner = 0; corner < 4; corner++) {
      const vertex = quads[i + corner];
      const next = quads[i + ((corner + 1) % 4)];
      const previous = quads[i + ((corner + 3) % 4)];
      count[vertex]++;
      for (let axis = 0; axis < 3; axis++) {
        after[vertex * 3 + axis] += positions[next * 3 + axis];
        before[vertex * 3 + axis] += positions[previous * 3 + axis];
      }
    }
  }
  const normals: number[] = [];
  for (let vertex = 0; vertex < count.length; vertex++) {
    const n = vertex * 3;
    point.fromArray(positions, n);
    // Around an inner vertex, every neighbour comes after one quad and before another.
    const inner = [n, n + 1, n + 2].every((i) => Math.abs(after[i] - before[i]) < 1e-6);
    if (inner && count[vertex] > 0) {
      point.lerp(normal.fromArray(after, n).divideScalar(count[vertex]), 0.6);
    }
    for (let step = 0; step < 2; step++) {
      fieldNormal(field, point.x, point.y, point.z, normal);
      point.addScaledVector(normal, -field(point.x, point.y, point.z));
    }
    point.toArray(positions, n);
    normals.push(normal.x, normal.y, normal.z);
  }
  return normals;
}

// Surface nets: one vertex per crossed cell, one quad per crossed edge.
export function surfaceNets(field: Field, options: GridOptions): Surface {
  const { frame, min, max, cell, keep } = options;
  const positions: number[] = [];
  const quads: number[] = [];
  const size = [0, 1, 2].map((i) => Math.max(1, Math.ceil((max[i] - min[i]) / cell[i])));
  const [nx, ny, nz] = size.map((n) => n + 1);
  const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)].map((axis, i) =>
    axis.applyQuaternion(frame.rotation).multiplyScalar(cell[i]),
  );
  const origin = new Vector3(...min).applyQuaternion(frame.rotation).add(frame.position);
  const at = (i: number, j: number, k: number, out: Vector3) =>
    out
      .copy(origin)
      .addScaledVector(axes[0], i)
      .addScaledVector(axes[1], j)
      .addScaledVector(axes[2], k);

  const values = new Float32Array(nx * ny * nz);
  const strides = [1, nx, nx * ny];
  for (let k = 0, n = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++, n++) {
        at(i, j, k, point);
        values[n] = field(point.x, point.y, point.z);
      }
    }
  }

  const vertices = new Int32Array(values.length).fill(-1);
  const corners = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const offsets = corners.map(([i, j, k]) => i * strides[0] + j * strides[1] + k * strides[2]);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const n = i + j * strides[1] + k * strides[2];
        let inside = 0;
        for (const offset of offsets) if (values[n + offset] < 0) inside++;
        if (inside === 0 || inside === 8) continue;
        let x = 0;
        let y = 0;
        let z = 0;
        let count = 0;
        for (let c = 0; c < 8; c++) {
          for (let axis = 0; axis < 3; axis++) {
            if (corners[c][axis] === 1) continue;
            const a = values[n + offsets[c]];
            const b = values[n + offsets[c] + strides[axis]];
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            x += corners[c][0] + (axis === 0 ? t : 0);
            y += corners[c][1] + (axis === 1 ? t : 0);
            z += corners[c][2] + (axis === 2 ? t : 0);
            count++;
          }
        }
        at(i + x / count, j + y / count, k + z / count, point);
        if (keep && !keep(point)) continue;
        vertices[n] = positions.length / 3;
        positions.push(point.x, point.y, point.z);
      }
    }
  }

  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const n = i + j * strides[1] + k * strides[2];
        const solid = values[n] < 0;
        for (let axis = 0; axis < 3; axis++) {
          if (values[n + strides[axis]] < 0 === solid) continue;
          const u = strides[(axis + 1) % 3];
          const v = strides[(axis + 2) % 3];
          const quad = [n, n - u, n - u - v, n - v].map((cellIndex) => vertices[cellIndex]);
          if (quad.some((vertex) => vertex < 0)) continue;
          quads.push(...(solid ? quad : quad.reverse()));
        }
      }
    }
  }
  const normals = relax(field, quads, positions);
  const indices: number[] = [];
  for (let i = 0; i < quads.length; i += 4) {
    const [a, b, c, d] = quads.slice(i, i + 4);
    indices.push(a, b, c, a, c, d);
  }
  return { positions, normals, indices };
}

export interface CastOptions {
  rows: number;
  columns: number;
  // Joins the last column to the first one.
  wrap: boolean;
  // Ray from inside the volume toward the skin.
  ray: (row: number, column: number, origin: Vector3, direction: Vector3) => void;
  // Quads whose four corners are all rejected are not emitted.
  keep?: Region;
}

const origin = new Vector3();
const direction = new Vector3();

// Distance from a point inside a volume to its skin, along a unit direction.
export function exitDistance(field: Field, from: Vector3, along: Vector3): number {
  const sample = (t: number) =>
    field(from.x + along.x * t, from.y + along.y * t, from.z + along.z * t);
  let t = 0;
  let value = sample(0);
  let before = 0;
  let valueBefore = value;
  for (let i = 0; i < 48 && value < 0; i++) {
    before = t;
    valueBefore = value;
    t += Math.max(-value, 0.0012);
    value = sample(t);
  }
  for (let i = 0; i < 4 && value - valueBefore > 1e-9; i++) {
    const middle = before + ((t - before) * -valueBefore) / (value - valueBefore);
    const found = sample(middle);
    if (Math.abs(found) < 1e-5) return middle;
    if (found < 0) {
      before = middle;
      valueBefore = found;
    } else {
      t = middle;
      value = found;
    }
  }
  return (before + t) / 2;
}

// Regular grid of rays: the topology follows the shape, with vertices where they matter.
export function castGrid(field: Field, options: CastOptions): Surface {
  const { rows, columns, wrap, ray, keep } = options;
  const surface: Surface = { positions: [], normals: [], indices: [] };
  const kept: boolean[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      ray(row, column, origin, direction);
      direction.normalize();
      point.copy(origin).addScaledVector(direction, exitDistance(field, origin, direction));
      kept.push(!keep || keep(point));
      fieldNormal(field, point.x, point.y, point.z, normal);
      surface.positions.push(point.x, point.y, point.z);
      surface.normals.push(normal.x, normal.y, normal.z);
    }
  }
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < (wrap ? columns : columns - 1); column++) {
      const a = row * columns + column;
      const b = row * columns + ((column + 1) % columns);
      const quad = [a, b, b + columns, a + columns];
      if (!quad.some((vertex) => kept[vertex])) continue;
      surface.indices.push(quad[0], quad[2], quad[1], quad[0], quad[3], quad[2]);
    }
  }
  return surface;
}

// Mirror image across the X = 0 plane.
export function mirrored(surface: Surface): Surface {
  const flip = (values: number[]) => values.map((value, i) => (i % 3 === 0 ? -value : value));
  const indices: number[] = [];
  for (let i = 0; i < surface.indices.length; i += 3) {
    indices.push(surface.indices[i], surface.indices[i + 2], surface.indices[i + 1]);
  }
  return { positions: flip(surface.positions), normals: flip(surface.normals), indices };
}
