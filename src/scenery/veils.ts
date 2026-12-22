import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

// Point of a soft translucent sheet, filled by the shape callbacks.
export interface VeilVertex {
  position: Vector3;
  // Offset from `position`, to the right and up, in the plane that faces the eye.
  right: number;
  up: number;
  alpha: number;
  // Mist: from 0 in the shade to 1 in the light. Falling water: from -1 to 1 across the ribbon.
  tone: number;
  // Meters along the two directions of the sheet: the shader reads its noise there.
  u: number;
  v: number;
  // 0 for drifting mist, 1 for falling water.
  stream: number;
}

export interface VeilBuilder {
  // Landmark abscissa of the sheets to come: the coast wraps each of them as a whole.
  anchor: number;
  sheet(
    rows: number,
    columns: number,
    place: (vertex: VeilVertex, row: number, column: number) => void,
  ): void;
  build(): BufferGeometry;
}

// Mist, clouds and waterfalls, gathered in a single draw call.
export function createVeilBuilder(): VeilBuilder {
  const positions: number[] = [];
  const veils: number[] = [];
  const looks: number[] = [];
  const indices: number[] = [];

  const builder: VeilBuilder = {
    anchor: 0,
    sheet(rows, columns, place) {
      const first = positions.length / 3;
      const vertex: VeilVertex = {
        position: new Vector3(),
        right: 0,
        up: 0,
        alpha: 0,
        tone: 1,
        u: 0,
        v: 0,
        stream: 0,
      };
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          place(vertex, row, column);
          positions.push(vertex.position.x, vertex.position.y, vertex.position.z);
          veils.push(vertex.u, vertex.v, vertex.stream, builder.anchor);
          looks.push(vertex.alpha, vertex.tone, vertex.right, vertex.up);
        }
      }
      for (let row = 0; row < rows - 1; row++) {
        for (let column = 0; column < columns - 1; column++) {
          const a = first + row * columns + column;
          const b = a + columns;
          // Nothing to draw where the four corners are transparent.
          if ([a, a + 1, b, b + 1].every((i) => looks[i * 4] < 0.004)) continue;
          indices.push(a, a + 1, b + 1, a, b + 1, b);
        }
      }
    },
    build() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute('veil', new BufferAttribute(new Float32Array(veils), 4));
      geometry.setAttribute('look', new BufferAttribute(new Float32Array(looks), 4));
      geometry.setIndex(indices);
      return geometry;
    },
  };
  return builder;
}
