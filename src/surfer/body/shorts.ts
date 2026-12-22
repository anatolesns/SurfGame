import { Quaternion, Vector3 } from 'three';
import { BONE, type Proportions } from '@src/surfer/skeleton';
import { type Field, type Frame, smoothMin } from './field';
import { loft, type Section } from './loft';
import { mirrorVolume } from './physique';
import { castGrid, mirrored, type Surface, surfaceNets } from './surface';

// Hem on the thigh axis, from the hip joint, and waistband height on the standing body.
export const SHORTS = { hem: 0.238, waist: 0.996 };

const SLEEVE: readonly Section[] = [
  [0.02, 0, -0.004, 0.088, 0.082, 0.084, 0.1],
  [0.08, 0, -0.006, 0.092, 0.091, 0.095, 0.105],
  [0.16, 0, -0.01, 0.094, 0.094, 0.1, 0.108],
  [0.238, 0, -0.013, 0.095, 0.095, 0.101, 0.111],
];
const COLUMNS = 30;

// Adds the thickness of the cloth behind the last ring of a surface, then a strip of lining.
function foldEdge(surface: Surface, columns: number, inward: Vector3): void {
  const { positions, normals, indices } = surface;
  const ring = positions.length / 3 - columns;
  const start = positions.length / 3;
  const point = new Vector3();
  const normal = new Vector3();
  const layers = [
    { depth: 0.004, along: 0, edge: true },
    { depth: 0.005, along: 0.04, edge: false },
  ];
  for (const { depth, along, edge } of layers) {
    for (let i = 0; i < columns; i++) {
      point.fromArray(positions, (ring + i) * 3);
      normal.fromArray(normals, (ring + i) * 3);
      point.addScaledVector(normal, -depth).addScaledVector(inward, along);
      if (edge) normal.multiplyScalar(-0.2).sub(inward).normalize();
      else normal.negate();
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
    }
  }
  [ring, start].forEach((from, layer) => {
    const to = start + layer * columns;
    for (let i = 0; i < columns; i++) {
      const next = (i + 1) % columns;
      indices.push(from + i, to + next, from + next, from + i, to + i, to + next);
    }
  });
}

// Boardshorts cut around the body: a loose sleeve on each thigh, gathered at the waist.
export function cutShorts(
  body: Field,
  p: Proportions,
  frames: readonly Frame[],
): { cloth: Field; surfaces: Surface[] } {
  const thigh = frames[BONE.thigh];
  const sleeve = loft(thigh, SLEEVE, { blend: 0.05, down: true, square: 0.1, caps: [0.06, 0.2] });
  const other = mirrorVolume(sleeve);
  const side = new Vector3(1, 0, 0).applyQuaternion(thigh.rotation);
  const front = new Vector3(0, 0, 1).applyQuaternion(thigh.rotation);
  const down = new Vector3(0, -1, 0).applyQuaternion(thigh.rotation);
  const offset = new Vector3();

  const cloth: Field = (x, y, z) => {
    const near = x < 0 ? other : sleeve;
    const loose = smoothMin(body(x, y, z) - 0.0075, near.distance(x, y, z), 0.035);
    // Folds run down the sleeve and deepen toward the hem.
    offset.set(Math.abs(x), y, z).sub(thigh.position);
    const along = offset.dot(down);
    const angle = Math.atan2(offset.dot(side), offset.dot(front));
    const depth = 0.0052 * Math.min(1, Math.max(0, (along - 0.03) / 0.19));
    const slack = Math.max(0, 0.35 - Math.cos(angle - 0.5));
    return loose + depth * slack * Math.sin(angle * 5 + along * 14);
  };

  const leg = castGrid(cloth, {
    rows: 8,
    columns: COLUMNS,
    wrap: true,
    ray(row, column, origin, direction) {
      const s = 0.062 + ((SHORTS.hem - 0.062) * row) / 7;
      origin.copy(thigh.position).addScaledVector(down, s);
      const angle = (column / COLUMNS) * Math.PI * 2;
      direction.copy(front).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    },
  });
  foldEdge(leg, COLUMNS, down.clone().negate());

  const waist = castGrid(cloth, {
    rows: 4,
    columns: 36,
    wrap: true,
    ray(row, column, origin, direction) {
      const angle = (column / 36) * Math.PI * 2;
      direction.set(Math.sin(angle), 0, Math.cos(angle));
      // A little higher in the back. Rows go up, so the ring turns the other way.
      const top = SHORTS.waist - 0.007 * Math.cos(angle);
      origin.set(0, top - 0.054 + 0.018 * row, 0);
      direction.x *= -1;
    },
  });
  foldEdge(waist, 36, new Vector3(0, -1, 0));

  const seat = surfaceNets(cloth, {
    frame: { position: new Vector3(), rotation: new Quaternion() },
    min: [-0.272, p.hip[1] - 0.2, -0.2],
    max: [0.272, SHORTS.waist - 0.02, 0.22],
    cell: [0.017, 0.017, 0.017],
    keep(point) {
      offset.set(Math.abs(point.x), point.y, point.z).sub(thigh.position);
      return point.y < SHORTS.waist - 0.03 && offset.dot(down) < 0.092;
    },
  });
  return { cloth, surfaces: [seat, waist, leg, mirrored(leg)] };
}
