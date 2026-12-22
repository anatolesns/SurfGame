import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';

// Scratch vertex filled by the shape callbacks. Every field but the position keeps its value from
// one vertex to the next, so a shape sets only what changes.
export interface Vertex {
  position: Vector3;
  color: Color;
  // Meters moved by the wind.
  sway: number;
  // Light emitted at night.
  glow: number;
  // Sunlight that crosses the leaves.
  sheer: number;
  // Strength of the leaf clusters drawn by the shader. Below 0, cracks of a rock.
  leafy: number;
}

export interface MeshBuilder {
  // Applied to everything added from now on.
  readonly transform: Matrix4;
  // Landmark abscissa of the object being built: the coast wraps it as a whole.
  anchor: number;
  // Smooth surface through a grid of points. Going up the rows, columns turn clockwise seen from
  // above so that the outside is visible.
  surface(
    rows: number,
    columns: number,
    place: (vertex: Vertex, row: number, column: number) => void,
    options?: { closed?: boolean; lift?: number },
  ): void;
  // Flat convex polygon, counter-clockwise seen from its visible side.
  facet(points: readonly (readonly [number, number, number])[], color: Color, glow?: number): void;
  box(
    size: readonly [number, number, number],
    center: readonly [number, number, number],
    color: Color,
    glow?: number,
  ): void;
  build(): BufferGeometry;
}

const BOX_FACES: readonly (readonly (readonly [number, number, number])[])[] = [
  [
    [1, 0, 1],
    [1, 0, -1],
    [1, 1, -1],
    [1, 1, 1],
  ],
  [
    [-1, 0, -1],
    [-1, 0, 1],
    [-1, 1, 1],
    [-1, 1, -1],
  ],
  [
    [-1, 0, 1],
    [1, 0, 1],
    [1, 1, 1],
    [-1, 1, 1],
  ],
  [
    [1, 0, -1],
    [-1, 0, -1],
    [-1, 1, -1],
    [1, 1, -1],
  ],
  [
    [-1, 1, 1],
    [1, 1, 1],
    [1, 1, -1],
    [-1, 1, -1],
  ],
];

export function createMeshBuilder(): MeshBuilder {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const traits: number[] = [];
  const anchors: number[] = [];
  const indices: number[] = [];
  const transform = new Matrix4();
  const vertex: Vertex = {
    position: new Vector3(),
    color: new Color(1, 1, 1),
    sway: 0,
    glow: 0,
    sheer: 0,
    leafy: 0,
  };
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();

  function push(): number {
    a.copy(vertex.position).applyMatrix4(transform);
    positions.push(a.x, a.y, a.z);
    normals.push(0, 0, 0);
    colors.push(vertex.color.r, vertex.color.g, vertex.color.b);
    traits.push(vertex.sway, vertex.glow, vertex.sheer, vertex.leafy);
    anchors.push(builder.anchor);
    return positions.length / 3 - 1;
  }

  // Accumulates the area-weighted normal of a triangle on its three corners.
  function triangle(i: number, j: number, k: number): void {
    a.fromArray(positions, i * 3);
    b.fromArray(positions, j * 3).sub(a);
    c.fromArray(positions, k * 3).sub(a);
    b.cross(c);
    if (b.lengthSq() < 1e-12) return;
    indices.push(i, j, k);
    for (const corner of [i, j, k]) {
      normals[corner * 3] += b.x;
      normals[corner * 3 + 1] += b.y;
      normals[corner * 3 + 2] += b.z;
    }
  }

  function surface(
    rows: number,
    columns: number,
    place: (vertex: Vertex, row: number, column: number) => void,
    { closed = false, lift = 0 }: { closed?: boolean; lift?: number } = {},
  ): void {
    const first = positions.length / 3;
    vertex.sway = vertex.glow = vertex.sheer = vertex.leafy = 0;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        place(vertex, row, column);
        push();
      }
    }
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < (closed ? columns : columns - 1); column++) {
        const i = first + row * columns + column;
        const j = first + row * columns + ((column + 1) % columns);
        triangle(i, j, j + columns);
        triangle(i, j + columns, i + columns);
      }
    }
    finish(first, lift);
  }

  // `lift` bends the normals of thin foliage upward, for a softer light.
  function finish(first: number, lift: number): void {
    for (let i = first; i < positions.length / 3; i++) {
      a.fromArray(normals, i * 3).normalize();
      a.y += lift;
      a.normalize().toArray(normals, i * 3);
    }
  }

  function facet(
    points: readonly (readonly [number, number, number])[],
    color: Color,
    glow = 0,
  ): void {
    const first = positions.length / 3;
    vertex.color.copy(color);
    vertex.glow = glow;
    vertex.sway = vertex.sheer = vertex.leafy = 0;
    for (const [x, y, z] of points) {
      vertex.position.set(x, y, z);
      push();
    }
    for (let i = 2; i < points.length; i++) triangle(first, first + i - 1, first + i);
    finish(first, 0);
  }

  function box(
    [w, h, d]: readonly [number, number, number],
    [x, y, z]: readonly [number, number, number],
    color: Color,
    glow = 0,
  ): void {
    for (const face of BOX_FACES) {
      facet(
        face.map(([i, j, k]): [number, number, number] => [
          x + (i * w) / 2,
          y + j * h,
          z + (k * d) / 2,
        ]),
        color,
        glow,
      );
    }
  }

  function build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    geometry.setAttribute('traits', new BufferAttribute(new Float32Array(traits), 4));
    geometry.setAttribute('anchor', new BufferAttribute(new Float32Array(anchors), 1));
    geometry.setIndex(indices);
    return geometry;
  }

  const builder: MeshBuilder = { transform, anchor: 0, surface, facet, box, build };
  return builder;
}
