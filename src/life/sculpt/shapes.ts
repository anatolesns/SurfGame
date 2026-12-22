import { Matrix3, type Matrix4, Vector3 } from 'three';

// Raw surface data, cheap to transform before the final merge.
export interface Shape {
  positions: Float32Array;
  normals: Float32Array;
  // Surface coordinates in [0, 1], for the painters.
  uvs: Float32Array;
  indices: number[];
}

type SurfacePoint = (u: number, v: number, out: Vector3) => void;

const a = new Vector3();
const b = new Vector3();
const c = new Vector3();

function read(source: Float32Array, index: number, out: Vector3): Vector3 {
  return out.set(source[index * 3], source[index * 3 + 1], source[index * 3 + 2]);
}

function write(target: Float32Array, index: number, value: Vector3): void {
  target[index * 3] = value.x;
  target[index * 3 + 1] = value.y;
  target[index * 3 + 2] = value.z;
}

function accumulate(target: Float32Array, index: number, value: Vector3): void {
  target[index * 3] += value.x;
  target[index * 3 + 1] += value.y;
  target[index * 3 + 2] += value.z;
}

// Gives the same normal to vertices that share a position.
function weld(normals: Float32Array, indices: readonly number[]): void {
  const sum = new Vector3();
  for (const index of indices) sum.add(read(normals, index, a));
  for (const index of indices) write(normals, index, sum);
}

// Smooth parametric patch. `closed` joins the v = 0 and v = 1 borders. Two columns at the same
// place make a crease.
export function surface(columns: number, rows: number, at: SurfacePoint, closed = false): Shape {
  const stride = rows + 1;
  const count = (columns + 1) * stride;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const indices: number[] = [];
  const point = new Vector3();

  for (let i = 0, index = 0; i <= columns; i++) {
    for (let j = 0; j <= rows; j++, index++) {
      at(i / columns, j / rows, point);
      write(positions, index, point);
      uvs[index * 2] = i / columns;
      uvs[index * 2 + 1] = j / rows;
    }
  }
  const triangle = (p: number, q: number, r: number) => {
    read(positions, p, a);
    read(positions, q, b).sub(a);
    read(positions, r, c).sub(a);
    b.cross(c);
    if (b.lengthSq() < 1e-16) return;
    indices.push(p, q, r);
    accumulate(normals, p, b);
    accumulate(normals, q, b);
    accumulate(normals, r, b);
  };
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const p = i * stride + j;
      triangle(p, p + stride, p + 1);
      triangle(p + stride, p + stride + 1, p + 1);
    }
  }

  if (closed) {
    for (let i = 0; i <= columns; i++) weld(normals, [i * stride, i * stride + rows]);
    for (const start of [0, columns * stride]) {
      const ring = Array.from({ length: stride }, (_, j) => start + j);
      const pole = read(positions, start, c.clone());
      if (ring.every((index) => read(positions, index, a).distanceToSquared(pole) < 1e-10)) {
        weld(normals, ring);
      }
    }
  }
  for (let index = 0; index < count; index++) {
    write(normals, index, read(normals, index, a).normalize());
  }
  return { positions, normals, uvs, indices };
}

// Levels are [height, half depth along X, half width along Z, shift along X].
export type Level = readonly [number, number, number, number?];

// Vertical body of elliptic sections. Repeat a level to get a crease.
export function stack(levels: readonly Level[], sides: number): Shape {
  return surface(
    levels.length - 1,
    sides,
    (u, v, out) => {
      const [y, depth, width, shift = 0] = levels[Math.round(u * (levels.length - 1))];
      const angle = v * Math.PI * 2;
      out.set(shift + depth * Math.cos(angle), y, width * Math.sin(angle));
    },
    true,
  );
}

// Sections are [position along X, height of the axis, half height, half width].
export type Section = readonly [number, number, number, number];

// Horizontal body of elliptic sections.
export function spindle(sections: readonly Section[], sides: number): Shape {
  return surface(
    sections.length - 1,
    sides,
    (u, v, out) => {
      const [x, y, height, width] = sections[Math.round(u * (sections.length - 1))];
      const angle = v * Math.PI * 2;
      out.set(x, y + height * Math.cos(angle), width * Math.sin(angle));
    },
    true,
  );
}

export function ellipsoid(rx: number, ry: number, rz: number, rings: number, sides: number): Shape {
  const levels = Array.from({ length: rings + 1 }, (_, i): Level => {
    const angle = (i / rings) * Math.PI;
    return [-ry * Math.cos(angle), rx * Math.sin(angle), rz * Math.sin(angle)];
  });
  return stack(levels, sides);
}

// Round bar along a path, closed at both ends. `radii` holds one value per point, or a single one.
export function tube(path: readonly Vector3[], radii: readonly number[], sides: number): Shape {
  const last = path.length - 1;
  const rings = path.map((center, i) => {
    const tangent = path[Math.min(i + 1, last)].clone();
    tangent.sub(path[Math.max(i - 1, 0)]).normalize();
    return { center, tangent, across: new Vector3(), up: new Vector3() };
  });
  const { tangent } = rings[0];
  let across = Math.abs(tangent.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  for (const ring of rings) {
    across = across.clone().addScaledVector(ring.tangent, -across.dot(ring.tangent)).normalize();
    ring.across.copy(across);
    ring.up.crossVectors(ring.tangent, across);
  }
  return surface(
    last + 2,
    sides,
    (u, v, out) => {
      const column = Math.round(u * (last + 2));
      const i = Math.min(Math.max(column - 1, 0), last);
      const radius = column === 0 || column === last + 2 ? 0 : (radii[i] ?? radii[0]);
      const angle = v * Math.PI * 2;
      out.copy(rings[i].center);
      out.addScaledVector(rings[i].across, radius * Math.cos(angle));
      out.addScaledVector(rings[i].up, radius * Math.sin(angle));
    },
    true,
  );
}

interface BladeOptions {
  // Position of the leading and trailing edges along the span, u = 0 at the root.
  lead: (u: number, out: Vector3) => void;
  trail: (u: number, out: Vector3) => void;
  thickness: (u: number) => number;
  spans: number;
  chords: number;
}

// Fin or wing with a rounded leading edge and a sharp trailing edge.
export function blade({ lead, trail, thickness, spans, chords }: BladeOptions): Shape {
  const front = new Vector3();
  const back = new Vector3();
  lead(0, front);
  trail(0, back);
  const normal = back.clone().sub(front);
  lead(0.8, front);
  normal.cross(front.sub(back)).normalize();
  return surface(
    spans,
    chords * 2,
    (u, v, out) => {
      const k = v * 2 - 1;
      const chord = (1 - Math.cos(Math.abs(k) * Math.PI)) / 2;
      const lift = Math.sign(k) * thickness(u) * 1.3 * Math.sqrt(chord) * (1 - chord);
      lead(u, front);
      trail(u, back);
      out.lerpVectors(front, back, chord).addScaledVector(normal, lift);
    },
    true,
  );
}

// Box with rounded-looking edges: the bevel blends the normals of the faces it joins.
export function box(width: number, height: number, depth: number, bevel = 0): Shape {
  const half = [width / 2, height / 2, depth / 2];
  const positions = new Float32Array(72);
  const normals = new Float32Array(72);
  const sign = (corner: number, axis: number) => ((corner >> axis) & 1 ? 1 : -1);
  for (let corner = 0; corner < 8; corner++) {
    for (let axis = 0; axis < 3; axis++) {
      const at = (corner * 3 + axis) * 3;
      for (let i = 0; i < 3; i++) {
        positions[at + i] = sign(corner, i) * (i === axis ? half[i] : half[i] - bevel);
      }
      normals[at + axis] = sign(corner, axis);
    }
  }
  const indices: number[] = [];
  const triangle = (p: number, q: number, r: number) => {
    read(positions, p, a);
    read(positions, q, b).sub(a);
    read(positions, r, c).sub(a);
    const facing = b.cross(c).dot(read(normals, p, c)) + b.dot(read(normals, r, c));
    indices.push(p, ...(facing > 0 ? [q, r] : [r, q]));
  };
  for (let axis = 0; axis < 3; axis++) {
    const [s, t] = [1 << ((axis + 1) % 3), 1 << ((axis + 2) % 3)];
    for (const side of [0, 1 << axis]) {
      const at = (corner: number) => (side | corner) * 3 + axis;
      triangle(at(0), at(s), at(s | t));
      triangle(at(0), at(s | t), at(t));
    }
    if (bevel === 0) continue;
    const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const corner of [0, s, t, s | t]) {
      const other = corner | (1 << axis);
      triangle(corner * 3 + p, other * 3 + p, other * 3 + q);
      triangle(corner * 3 + p, other * 3 + q, corner * 3 + q);
    }
  }
  if (bevel > 0) {
    for (let corner = 0; corner < 8; corner++) triangle(corner * 3, corner * 3 + 1, corner * 3 + 2);
  }
  return { positions, normals, uvs: new Float32Array(48), indices };
}

// Moves a shape in place. Mirrors are allowed.
export function place(shape: Shape, matrix: Matrix4): Shape {
  const { positions, normals, indices } = shape;
  const normalMatrix = new Matrix3().getNormalMatrix(matrix);
  for (let index = 0; index < positions.length / 3; index++) {
    write(positions, index, read(positions, index, a).applyMatrix4(matrix));
    write(normals, index, read(normals, index, a).applyNormalMatrix(normalMatrix));
  }
  if (matrix.determinant() < 0) indices.reverse();
  return shape;
}
