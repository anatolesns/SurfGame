import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { clamp, lerp, smoothstep } from '@src/core/math';
import {
  deckHeight,
  deckProfile,
  HALF_LENGTH,
  halfWidth,
  PAD,
  padFront,
  padHalfWidth,
  padHeight,
  railApex,
  rocker,
  thickness,
} from './boardShape';

// Size in meters of the area painted for each face of the board.
export const ART = { length: 1.92, width: 0.54 };
// Corner of the bottom artwork, beyond the outline, that colors the fins.
export const FIN_ART = { x: 0.83, z: 0.17, length: 0.12, height: 0.09 };

type Shape = (u: number, v: number, out: Vector3) => Vector3;

interface Sheet {
  columns: readonly number[];
  rows: readonly number[];
  shape: Shape;
  uv: (point: Vector3) => [number, number];
  // Roughness and rim of the finish.
  finish: readonly [number, number];
  flip?: boolean;
}

function deckUv({ x, z }: { x: number; z: number }): [number, number] {
  return [x / ART.length + 0.5, 0.75 - (z / ART.width) * 0.5];
}

function bottomUv({ x, z }: { x: number; z: number }): [number, number] {
  return [x / ART.length + 0.5, 0.25 + (z / ART.width) * 0.5];
}

function range(from: number, to: number, count: number): number[] {
  return Array.from({ length: count + 1 }, (_, i) => lerp(from, to, i / count));
}

// Nose and tail tips close by flattening the section onto the rail line.
function tipScale(x: number): number {
  const tail = Math.sqrt(Math.max(0, 1 - smoothstep(-0.915, -HALF_LENGTH, x) ** 2));
  const nose = Math.sqrt(Math.max(0, 1 - smoothstep(0.9, HALF_LENGTH, x) ** 2));
  return Math.min(tail, nose);
}

const deck: Shape = (x, t, out) => {
  const side = Math.sin((t * Math.PI) / 2);
  const apex = railApex(x);
  const rise = lerp(apex, 1, deckProfile(Math.abs(side)) * tipScale(x));
  return out.set(x, rocker(x) + thickness(x) * rise, side * halfWidth(x));
};

const bottom: Shape = (x, t, out) => {
  const side = Math.sin((t * Math.PI) / 2);
  const apex = railApex(x);
  // Rounded rail in front, hard edge toward the tail, slight concave under the feet.
  const hardness = lerp(16, 5, smoothstep(-0.75, 0.1, x));
  const drop = Math.sqrt(Math.max(0, 1 - Math.abs(side) ** hardness)) * tipScale(x);
  const concave = 0.004 * (1 - side * side) * smoothstep(0.7, 0.1, Math.abs(x + 0.1));
  return out.set(x, rocker(x) + thickness(x) * apex * (1 - drop) + concave, side * halfWidth(x));
};

// `s` is the distance to the stringer divided by the half width of the pad.
const pad: Shape = (along, s, out) => {
  const front = padFront(s * padHalfWidth(PAD.front));
  const x = PAD.tail + (front - PAD.tail) * along;
  const z = s * padHalfWidth(x);
  const height = padHeight(x, z);
  return out.set(x, deckHeight(x, z) - (height > 0.002 ? 0 : 0.003), z);
};

function finShape(
  x: number,
  z: number,
  cant: number,
  toe: number,
  height: number,
  face: number,
): Shape {
  return (along, up, out) => {
    // Raked outline: the leading edge sweeps back faster than the trailing edge.
    const lead = 0.055 - 0.02 * up - 0.1 * up ** 2.1;
    const trail = -0.055 - 0.036 * up - 0.022 * up ** 3;
    const tip = Math.sqrt(1 - smoothstep(0.72, 1, up) ** 2);
    const middle = lerp(trail, lead, 0.4);
    const chord = lerp(middle, lerp(trail, lead, along), tip) * (height / 0.115);
    const foil = face * 0.0048 * Math.sin(Math.PI * Math.sqrt(1 - along)) * (1 - up * 0.75);
    const lean = Math.sin(cant) * up * height + foil;
    const cos = Math.cos(toe);
    const sin = Math.sin(toe);
    return out.set(
      x + chord * cos - lean * sin,
      rocker(x) + 0.004 - Math.cos(cant) * up * height,
      z + chord * sin + lean * cos,
    );
  };
}

function finSheets(): Sheet[] {
  const fins = [
    { x: -0.62, z: 0.128, cant: 0.12, toe: -0.055, height: 0.113 },
    { x: -0.62, z: -0.128, cant: -0.12, toe: 0.055, height: 0.113 },
    { x: -0.79, z: 0, cant: 0, toe: 0, height: 0.108 },
  ];
  return fins.flatMap(({ x, z, cant, toe, height }) =>
    [1, -1].map((face): Sheet => {
      const shape = finShape(x, z, cant, toe, height, face);
      return {
        columns: [0, 0.12, 0.4, 0.75, 1],
        rows: [0, 0.3, 0.55, 0.76, 0.9, 1],
        shape,
        uv: (point) =>
          bottomUv({
            x: FIN_ART.x + ((point.x - x) / 0.2) * FIN_ART.length,
            z: FIN_ART.z + (1 - (rocker(x) - point.y) / height) * FIN_ART.height,
          }),
        finish: [1, 0.6],
        flip: face < 0,
      };
    }),
  );
}

export function createBoardGeometry(): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const finishes: number[] = [];
  const indices: number[] = [];
  const point = new Vector3();
  const alongU = new Vector3();
  const alongV = new Vector3();
  const other = new Vector3();

  function addSheet({ columns, rows, shape, uv, finish, flip = false }: Sheet): void {
    const start = positions.length / 3;
    const step = 0.0015;
    for (const v of rows) {
      for (const u of columns) {
        const u0 = Math.max(columns[0], u - step);
        const u1 = Math.min(columns[columns.length - 1], u + step);
        const v0 = Math.max(rows[0], v - step);
        const v1 = Math.min(rows[rows.length - 1], v + step);
        shape(u1, v, alongU).sub(shape(u0, v, other));
        shape(u, v1, alongV).sub(shape(u, v0, other));
        alongV.cross(alongU).normalize();
        if (flip) alongV.negate();
        shape(u, v, point);
        positions.push(point.x, point.y, point.z);
        normals.push(alongV.x, alongV.y, alongV.z);
        uvs.push(...uv(point));
        finishes.push(...finish);
      }
    }
    for (let row = 0; row < rows.length - 1; row++) {
      for (let column = 0; column < columns.length - 1; column++) {
        const a = start + row * columns.length + column;
        const b = a + 1;
        const c = a + columns.length;
        const d = c + 1;
        if (flip) indices.push(a, b, d, a, d, c);
        else indices.push(a, d, b, a, c, d);
      }
    }
  }

  const stations = [
    ...[-0.94, -0.9385, -0.934, -0.926, -0.912, -0.89],
    ...range(-0.86, 0.78, 18),
    ...[0.82, 0.855, 0.885, 0.908, 0.924, 0.935, 0.94],
  ];
  addSheet({ columns: stations, rows: range(-1, 1, 16), shape: deck, uv: deckUv, finish: [1, 1] });
  addSheet({
    columns: stations,
    rows: range(-1, 1, 12),
    shape: bottom,
    uv: bottomUv,
    finish: [1, 1],
    flip: true,
  });
  addSheet({
    columns: [-0.015, -0.005, 0.01, 0.05, 0.1, 0.19, ...range(0.32, 0.985, 6), 1.006, 1.016],
    rows: [
      ...[-1.045, -1.015, -0.965, -0.7, -0.36, -0.22, -0.09],
      ...[0.09, 0.22, 0.36, 0.7, 0.965, 1.015, 1.045],
    ],
    shape: pad,
    // The sides take the color of the top.
    uv: ({ x, z }) => {
      const inner = Math.max(x, PAD.tail + 0.004);
      const reach = padHalfWidth(inner) - 0.004;
      return deckUv({ x: inner, z: clamp(z, -reach, reach) });
    },
    finish: [4, 0.35],
  });
  finSheets().forEach(addSheet);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('finish', new Float32BufferAttribute(finishes, 2));
  geometry.setIndex(indices);
  return geometry;
}
