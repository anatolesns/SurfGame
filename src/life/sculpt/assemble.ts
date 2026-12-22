import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { type Shape } from '@src/life/sculpt/shapes';

export type Painter = (
  position: Vector3,
  normal: Vector3,
  u: number,
  v: number,
  out: Color,
) => void;

export interface Piece {
  shape: Shape;
  // Linear color, or a function of the surface.
  color: Color | Painter;
  // Values repeated on every vertex of the piece, by attribute name.
  constants?: Partial<Record<string, readonly number[]>>;
}

export function paint(r: number, g: number, b: number): Color {
  return new Color().setRGB(r, g, b);
}

// Merges painted pieces into one geometry. `defaults` lists the extra attributes.
export function assemble(
  pieces: readonly Piece[],
  defaults: Record<string, readonly number[]> = {},
): BufferGeometry {
  const count = pieces.reduce((sum, { shape }) => sum + shape.positions.length / 3, 0);
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const extras = Object.entries(defaults).map(([name, fallback]) => ({
    name,
    fallback,
    data: new Float32Array(count * fallback.length),
  }));
  const indices: number[] = [];
  const position = new Vector3();
  const normal = new Vector3();
  const color = new Color();

  let offset = 0;
  for (const { shape, color: paintWith, constants } of pieces) {
    const size = shape.positions.length / 3;
    positions.set(shape.positions, offset * 3);
    normals.set(shape.normals, offset * 3);
    for (const index of shape.indices) indices.push(index + offset);
    for (const { name, fallback, data } of extras) {
      const values = constants?.[name] ?? fallback;
      for (let i = 0; i < size; i++) data.set(values, (offset + i) * fallback.length);
    }
    for (let i = 0; i < size; i++) {
      if (paintWith instanceof Color) {
        color.copy(paintWith);
      } else {
        position.fromArray(shape.positions, i * 3);
        normal.fromArray(shape.normals, i * 3);
        paintWith(position, normal, shape.uvs[i * 2], shape.uvs[i * 2 + 1], color);
      }
      color.toArray(colors, (offset + i) * 3);
    }
    offset += size;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  for (const { name, fallback, data } of extras) {
    geometry.setAttribute(name, new BufferAttribute(data, fallback.length));
  }
  geometry.setIndex(indices);
  return geometry;
}
