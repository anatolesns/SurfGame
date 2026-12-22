import { BufferAttribute, BufferGeometry } from 'three';
import { PROFILE } from '@src/wave/profile';

const HORIZON = 6500;

// Positions from `start` to `end`: the step begins at `first` and grows by `ratio`.
function growing(start: number, end: number, first: number, ratio: number): number[] {
  const direction = Math.sign(end - start);
  const values: number[] = [];
  let step = first;
  for (let x = start; (end - x) * direction > 0; x += step * direction, step *= ratio)
    values.push(x);
  values.push(end);
  return values;
}

function evenly(start: number, end: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => start + ((end - start) * i) / count);
}

// Grid in wave space, read by the vertex shader as (u, skin, distance beyond the skin's ends).
// It is dense around the lip and stretches to the horizon, so the sea is a single seamless sheet.
// The end of the lip, group 1, is torn: that costs the depth test, so nothing else pays for it.
export function createOceanGeometry(): BufferGeometry {
  const columns = [
    ...growing(-26, -HORIZON, 0.45, 1.13).reverse(),
    ...evenly(-26, 9, 190).slice(1),
    ...growing(9, HORIZON, 0.24, 1.075),
  ];
  const { trough, tip, landmarks } = PROFILE;
  const rows: [skin: number, beyond: number][] = [
    ...growing(0, -HORIZON, 0.9, 1.17)
      .reverse()
      .map((d): [number, number] => [0, d]),
    ...evenly(0, trough, 18)
      .slice(1)
      .map((s): [number, number] => [s, 0]),
    ...evenly(trough, tip - 1, 52).map((s): [number, number] => [s, 0]),
    ...evenly(tip - 1, tip + 1, 18).map((s): [number, number] => [s, 0]),
    ...evenly(tip + 1, 16, 26).map((s): [number, number] => [s, 0]),
    ...evenly(16, landmarks - 1, 18).map((s): [number, number] => [s, 0]),
    ...growing(0, HORIZON, 0.9, 1.22).map((d): [number, number] => [landmarks - 1, d]),
  ];

  const params = new Float32Array(columns.length * rows.length * 3);
  rows.forEach(([skin, beyond], r) =>
    columns.forEach((u, c) => params.set([u, skin, beyond], (r * columns.length + c) * 3)),
  );
  const indices = new Uint32Array((columns.length - 1) * (rows.length - 1) * 6);
  let n = 0;
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < columns.length - 1; c++) {
      const a = r * columns.length + c;
      const b = a + columns.length;
      indices.set([a, a + 1, b, b, a + 1, b + 1], n);
      n += 6;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(params, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  const strip = (columns.length - 1) * 6;
  const from = rows.findIndex(([skin]) => skin >= tip - 1) * strip;
  const to = rows.findIndex(([skin]) => skin >= tip + 1) * strip;
  geometry.addGroup(0, from, 0);
  geometry.addGroup(from, to - from, 1);
  geometry.addGroup(to, indices.length - to, 0);
  return geometry;
}
