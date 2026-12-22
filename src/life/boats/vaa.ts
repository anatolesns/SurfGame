import { type BufferGeometry, QuadraticBezierCurve3, Vector3 } from 'three';
import { lerp } from '@src/core/math';
import { figure, SKIN } from '@src/life/boats/figure';
import {
  across,
  at,
  type BoatDesign,
  buildBoat,
  type Hull,
  part,
  planking,
  sheerLine,
  smoothPath,
} from '@src/life/boats/kit';
import { paint, type Painter, type Piece } from '@src/life/sculpt/assemble';
import {
  box,
  ellipsoid,
  place,
  type Section,
  type Shape,
  spindle,
  surface,
  tube,
} from '@src/life/sculpt/shapes';

const LACQUER = paint(0.16, 0.035, 0.018);
const WOOD = paint(0.36, 0.17, 0.065);
const CREAM = paint(0.84, 0.72, 0.52);
const RED = paint(0.66, 0.075, 0.03);
const DARK = paint(0.05, 0.016, 0.012);
const OCHRE = paint(0.8, 0.36, 0.05);

const ends = (u: number) => Math.abs(u * 2 - 1);

const HULL: Hull = {
  stern: (t) => -3.95 - 0.62 * Math.pow(t, 1.5),
  bow: (t) => 3.85 + 0.75 * Math.pow(t, 1.4),
  keel: (u) => -0.24 + 0.2 * Math.pow(ends(u), 4),
  sheer: (u) => 0.37 + (u > 0.5 ? 0.42 : 0.66) * Math.pow(ends(u), 3.2),
  breadth: (u, t) => 0.29 * Math.pow(1 - Math.pow(ends(u), 2.6), 0.8) * Math.pow(t, 0.42) + 0.012,
};

// Row of alternating triangles, the zigzag of tapa cloth. `v` goes from one edge to the other.
function zigzag(count: number, point: (u: number, v: number, out: Vector3) => void): Piece[] {
  return Array.from({ length: count * 2 + 1 }, (_, i) => {
    const pointsUp = i % 2 === 1;
    const triangle = surface(1, 1, (u, v, out) => {
      const at = v === 0 ? i / 2 - 0.5 + u : i / 2;
      point(Math.min(Math.max(at / count, 0), 1), pointsUp ? v : 1 - v, out);
    });
    return part(triangle, pointsUp ? CREAM : RED, { thin: 0.85, rough: 0.85 });
  });
}

function hullPieces(): Piece[] {
  const { sheer, keel } = HULL;
  const inside: Painter = (_p, _n, _u, v, out) => out.copy(LACQUER).multiplyScalar(0.3 + 0.4 * v);
  const pieces: Piece[] = [
    ...planking(HULL, keel, (u) => sheer(u) - 0.15, 18, 3).map((s) =>
      part(s, LACQUER, { rough: 0.3 }),
    ),
    ...planking(
      HULL,
      (u) => sheer(u) - 0.15,
      (u) => sheer(u) - 0.045,
      18,
      1,
    ).map((s) => part(s, CREAM, { rough: 0.45 })),
    ...planking(HULL, (u) => sheer(u) - 0.045, sheer, 18, 1).map((s) =>
      part(s, RED, { rough: 0.4 }),
    ),
    part(
      across(HULL, 0.22, 0.76, 6, () => 0.08),
      inside,
    ),
    part(
      across(HULL, 0.01, 0.23, 6, (u) => sheer(u) - 0.02),
      WOOD,
      { rough: 0.45 },
    ),
    part(
      across(HULL, 0.75, 0.99, 6, (u) => sheer(u) - 0.02),
      WOOD,
      { rough: 0.45 },
    ),
  ];
  for (const side of [-1, 1]) {
    pieces.push(part(tube(sheerLine(HULL, side, 19), [0.026], 4), WOOD, { rough: 0.4 }));
  }
  // Carved ends.
  const stern = smoothPath(
    [
      new Vector3(-4.4, 0.92, 0),
      new Vector3(-4.78, 1.3, 0),
      new Vector3(-4.92, 1.78, 0),
      new Vector3(-4.7, 2.16, 0),
    ],
    7,
  );
  const prow = smoothPath(
    [new Vector3(4.4, 0.7, 0), new Vector3(4.86, 0.9, 0), new Vector3(5.12, 1.22, 0)],
    5,
  );
  pieces.push(
    part(tube(stern, [0.08, 0.085, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03], 6), LACQUER, {
      rough: 0.3,
    }),
    part(tube(prow, [0.075, 0.07, 0.06, 0.048, 0.036, 0.022], 6), LACQUER, { rough: 0.3 }),
  );
  return pieces;
}

const FLOAT: Section[] = [
  [-2.55, 0.1, 0.015, 0.015],
  [-2.2, 0.06, 0.085, 0.085],
  [-1.2, 0.03, 0.13, 0.12],
  [0.6, 0.03, 0.14, 0.13],
  [2, 0.06, 0.115, 0.105],
  [2.75, 0.18, 0.07, 0.065],
  [3.15, 0.36, 0.02, 0.02],
];
const FLOAT_SIDE = -2.45;

function outrigger(): Piece[] {
  const booms = [1.6, -1.05].map((x) =>
    part(
      tube(
        smoothPath(
          [
            new Vector3(x, 0.44, 0.42),
            new Vector3(x, 0.55, -0.2),
            new Vector3(x + 0.03, 0.66, -1.2),
            new Vector3(x + 0.08, 0.46, -2.1),
            new Vector3(x + 0.1, 0.1, FLOAT_SIDE),
          ],
          9,
        ),
        [0.045],
        5,
      ),
      WOOD,
      { rough: 0.45 },
    ),
  );
  const slats = Array.from({ length: 5 }, (_, i) =>
    part(place(box(2.75, 0.03, 0.17, 0.008), at(0.28, 0.655, -0.52 - i * 0.215)), WOOD),
  );
  return [
    part(place(spindle(FLOAT, 8), at(0, 0, FLOAT_SIDE)), RED, { rough: 0.35 }),
    ...booms,
    ...slats,
  ];
}

// Crab-claw sail: two curved spars meeting at the foot, and a hollow free edge.
const TACK = new Vector3(1.5, 0.78, 0);
const YARD = new QuadraticBezierCurve3(TACK, new Vector3(1.45, 4.2, 0), new Vector3(0.35, 7.1, 0));
const BOOM = new QuadraticBezierCurve3(
  TACK,
  new Vector3(-2.3, 0.95, 0),
  new Vector3(-3.75, 5.3, 0),
);
const front = new Vector3();
const back = new Vector3();

function sailPoint(u: number, v: number, out: Vector3): void {
  const reach = v * (1 - 0.2 * Math.sin(u * Math.PI));
  YARD.getPoint(reach, front);
  BOOM.getPoint(reach, back);
  out.lerpVectors(front, back, u);
  out.z = 0.55 * Math.sin(u * Math.PI) * Math.sin(Math.min(reach * 1.1, 1) * Math.PI * 0.8);
}

function sail(): Piece[] {
  const canvas = { thin: 0.85, rough: 0.85 };
  const strip = (from: number, to: number, rows: number): Shape =>
    surface(10, rows, (u, v, out) => sailPoint(u, lerp(from, to, v), out));
  return [
    part(strip(0, 0.6, 6), RED, canvas),
    part(strip(0.6, 0.635, 1), DARK, canvas),
    ...zigzag(9, (u, v, out) => sailPoint(u, lerp(0.635, 0.79, v), out)),
    part(strip(0.79, 0.825, 1), DARK, canvas),
    part(strip(0.825, 1, 2), OCHRE, canvas),
    part(tube(YARD.getPoints(9), [0.055], 5), WOOD),
    part(tube(BOOM.getPoints(11), [0.05], 5), WOOD),
  ];
}

const LANTERN = new Vector3(0.95, 1.75, -0.3);

function rigging(): Piece[] {
  const head = new Vector3(0.72, 5.4, -0.05);
  const stay = (x: number, y: number, z: number) => tube([head, new Vector3(x, y, z)], [0.014], 3);
  const streamer = surface(6, 1, (u, v, out) => {
    out.set(0.35 - u * 1.5, 7.1 - u * 0.22 + (v - 0.5) * 0.3 * (1 - u * 0.75), 0);
  });
  return [
    part(tube([new Vector3(0.62, 0.1, 0), head], [0.06, 0.04], 6), WOOD),
    part(stay(1.68, 0.2, FLOAT_SIDE), DARK),
    part(stay(-0.95, 0.2, FLOAT_SIDE), DARK),
    part(stay(-3.9, 0.85, 0), DARK),
    part(streamer, RED, { thin: 0.8, flutter: 1 }),
    part(place(ellipsoid(0.085, 0.11, 0.085, 5, 7), at(LANTERN.x, LANTERN.y, LANTERN.z)), CREAM, {
      glow: 1,
      rough: 0.2,
    }),
    part(
      tube(
        [
          new Vector3(0.66, 2.02, -0.02),
          new Vector3(0.95, 1.98, -0.3),
          new Vector3(0.95, 1.85, -0.3),
        ],
        [0.012],
        3,
      ),
      DARK,
    ),
  ];
}

function build(): BufferGeometry {
  const crew = [
    figure({
      ...{ x: -0.15, y: 0.67, z: -0.95, yaw: 1.25, posture: 'stand', skin: SKIN.brown },
      ...{ bottom: OCHRE, energy: 0.9 },
    }),
    figure({
      ...{ x: -2.35, y: 0.32, z: 0, yaw: 0.1, posture: 'canoe', skin: SKIN.deep, lean: 0.1 },
      ...{ bottom: RED, headgear: 'straw', energy: 0.5, raise: 'left', paddle: 'left' },
    }),
    figure({
      ...{ x: 2.45, y: 0.32, z: 0, yaw: 0.05, posture: 'canoe', skin: SKIN.tan, lean: 0.14 },
      ...{ top: CREAM, bottom: DARK, longHair: true, energy: 0.5, raise: 'left', paddle: 'left' },
    }),
  ].flat();
  return buildBoat([...hullPieces(), ...outrigger(), ...sail(), ...rigging(), ...crew], LANTERN);
}

// Sailing outrigger canoe. The float is on the port side, as in Tahiti.
export const VAA: BoatDesign = {
  build,
  lantern: LANTERN,
  length: 7.6,
  height: 6,
  tone: paint(0.3, 0.07, 0.03),
  sway: 0.035,
  crewed: true,
};
