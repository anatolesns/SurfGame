import { type BufferGeometry, QuadraticBezierCurve3, Vector3 } from 'three';
import { lerp, smoothstep } from '@src/core/math';
import { figure, SKIN } from '@src/life/boats/figure';
import {
  across,
  at,
  type BoatDesign,
  buildBoat,
  type Hull,
  hullPoint,
  part,
  planking,
  sheerLine,
} from '@src/life/boats/kit';
import { paint, type Painter, type Piece } from '@src/life/sculpt/assemble';
import { box, ellipsoid, place, type Shape, stack, surface, tube } from '@src/life/sculpt/shapes';

const WHITE = paint(0.78, 0.77, 0.73);
const TURQUOISE = paint(0.015, 0.3, 0.32);
const CORAL = paint(0.72, 0.11, 0.05);
const CREAM = paint(0.82, 0.7, 0.5);
const SUN = paint(0.86, 0.44, 0.04);
const WOOD = paint(0.32, 0.15, 0.06);
const DECK = paint(0.44, 0.27, 0.13);
const DARK = paint(0.02, 0.022, 0.028);

const FLOOR = 0.2;

const HULL: Hull = {
  stern: (t) => -3.15 - 0.16 * t,
  bow: (t) => 2.95 + 0.9 * Math.pow(t, 1.3),
  keel: (u) => -0.36 + 0.34 * smoothstep(0.68, 1, u),
  sheer: (u) => 0.74 + 0.08 * (1 - u) + 0.62 * Math.pow(u, 2.8),
  breadth: (u, t) => {
    const plan = u < 0.5 ? lerp(0.88, 1, smoothstep(0, 0.5, u)) : 1 - Math.pow((u - 0.5) * 2, 2.6);
    return 1.06 * plan * Math.pow(t, lerp(0.3, 0.75, u)) + 0.012;
  },
};

function hullPieces(): Piece[] {
  const { sheer, keel } = HULL;
  const bands: [(u: number) => number, (u: number) => number, number, Painter | typeof WHITE][] = [
    [keel, () => 0.05, 2, paint(0.16, 0.03, 0.02)],
    [() => 0.05, () => 0.11, 1, DARK],
    [() => 0.11, (u) => sheer(u) - 0.27, 2, WHITE],
    [(u) => sheer(u) - 0.27, (u) => sheer(u) - 0.21, 1, SUN],
    [(u) => sheer(u) - 0.21, sheer, 1, TURQUOISE],
  ];
  const pieces = bands.flatMap(([from, to, rows, color]) =>
    planking(HULL, from, to, 16, rows).map((shape) => part(shape, color, { rough: 0.38 })),
  );
  // Inner planks, darker toward the floor.
  const inner: Painter = (p, _n, _u, v, out) =>
    out
      .copy(TURQUOISE)
      .lerp(CREAM, 0.35)
      .multiplyScalar(0.35 + 0.65 * v * (p.x > 2.3 ? 0.5 : 1));
  for (const side of [-1, 1]) {
    pieces.push(
      part(
        surface(12, 1, (u, v, out) => {
          const along = 0.02 + u * 0.86;
          hullPoint(HULL, along, lerp(FLOOR, HULL.sheer(along), v), side, out);
          out.z -= side * 0.05;
        }),
        inner,
      ),
      part(tube(sheerLine(HULL, side, 17), [0.042], 5), WOOD, { rough: 0.45 }),
    );
  }
  const floor: Painter = (_p, _n, u, _v, out) =>
    out.copy(DECK).multiplyScalar(0.42 + 0.3 * smoothstep(0.5, 0.75, u));
  pieces.push(
    part(
      across(HULL, 0.02, 0.84, 8, () => FLOOR),
      floor,
    ),
    part(
      across(HULL, 0.7, 0.985, 7, (u) => HULL.sheer(u) - 0.05),
      DECK,
      { rough: 0.5 },
    ),
    part(transom(), WHITE, { rough: 0.4 }),
  );
  return pieces;
}

function transom(): Shape {
  return surface(4, 4, (u, v, out) => {
    hullPoint(HULL, 0, lerp(HULL.keel(0), HULL.sheer(0), u), 1, out);
    out.z *= v * 2 - 1;
  });
}

const ROOF = { from: -2.45, to: 0.55, half: 0.98, height: 2.28, stripes: 8 };

function roofPoint(x: number, k: number, out: Vector3): Vector3 {
  const sag = 0.035 * Math.sin(((x - ROOF.from) / (ROOF.to - ROOF.from)) * Math.PI * 2);
  return out.set(x, ROOF.height + 0.2 * Math.cos((k * Math.PI) / 2) - sag, k * ROOF.half);
}

// Striped canvas with a scalloped edge.
function awning(): Piece[] {
  const pieces: Piece[] = [];
  const width = (ROOF.to - ROOF.from) / ROOF.stripes;
  for (let i = 0; i < ROOF.stripes; i++) {
    const color = i % 2 === 0 ? CORAL : CREAM;
    const x = ROOF.from + i * width;
    const canvas = { rough: 0.85, thin: 0.75 };
    pieces.push(
      part(
        surface(1, 6, (u, v, out) => roofPoint(x + u * width, v * 2 - 1, out)),
        color,
        canvas,
      ),
    );
    for (const side of [-1, 1]) {
      const flap = surface(4, 1, (u, v, out) => {
        roofPoint(x + u * width, side, out);
        out.y -= v * (0.1 + 0.11 * Math.sin(u * Math.PI));
      });
      pieces.push(part(flap, color, canvas));
    }
  }
  const post = (x: number, side: number) => {
    const u = (x + 3.2) / 6.6;
    const foot = hullPoint(HULL, u, HULL.sheer(u), side, new Vector3());
    return tube([foot, roofPoint(x, side, new Vector3())], [0.026], 5);
  };
  for (const side of [-1, 1]) {
    for (const x of [ROOF.from + 0.08, ROOF.to - 0.08]) pieces.push(part(post(x, side), WOOD));
  }
  return pieces;
}

// Pennants between the bow staff and the awning.
function bunting(): Piece[] {
  const from = new Vector3(3.55, 2.5, 0);
  const to = new Vector3(ROOF.to, ROOF.height + 0.2, 0);
  const along = (k: number) => {
    const point = from.clone().lerp(to, k);
    point.y -= 0.32 * Math.sin(k * Math.PI);
    return point;
  };
  const colors = [CORAL, SUN, TURQUOISE, WHITE];
  const flags = Array.from({ length: 9 }, (_, i) => {
    const a = along((i + 0.12) / 9);
    const b = along((i + 0.88) / 9);
    const shape = surface(1, 1, (u, v, out) => {
      out.lerpVectors(a, b, v === 0 ? u : 0.5);
      out.y -= v * 0.27;
    });
    return part(shape, colors[i % 4], { thin: 0.8, rough: 0.9, flutter: 0.55 });
  });
  return [
    part(tube([new Vector3(3.45, 1.25, 0), from], [0.028, 0.018], 5), WOOD),
    part(
      tube(
        Array.from({ length: 9 }, (_, i) => along(i / 8)),
        [0.012],
        3,
      ),
      DARK,
    ),
    ...flags,
  ];
}

function gear(): Piece[] {
  const rod = (z: number) =>
    tube(
      new QuadraticBezierCurve3(
        new Vector3(-2.5, 0.8, z * 0.86),
        new Vector3(-3, 2.5, z * 1.05),
        new Vector3(-4.05, 3.95, z * 1.5),
      ).getPoints(9),
      [0.026, 0.024, 0.022, 0.02, 0.018, 0.016, 0.014, 0.012, 0.01, 0.008],
      4,
    );
  return [
    part(place(box(0.32, 0.05, 1.86, 0.01), at(-1.5, 0.62, 0)), DECK),
    part(place(box(0.32, 0.05, 1.98, 0.01), at(0.75, 0.66, 0)), DECK),
    part(place(box(0.62, 0.34, 0.42, 0.03), at(-0.55, FLOOR + 0.2, 0.42)), WHITE),
    part(place(box(0.64, 0.08, 0.44, 0.03), at(-0.55, FLOOR + 0.4, 0.42)), TURQUOISE),
    // Outboard engine.
    part(place(box(0.42, 0.46, 0.34, 0.09), at(-3.42, 1.06, 0, 0, 0.1)), DARK, { rough: 0.28 }),
    part(place(box(0.43, 0.07, 0.35, 0.02), at(-3.42, 0.95, 0, 0, 0.1)), CORAL, { rough: 0.3 }),
    part(place(box(0.2, 1, 0.13, 0.03), at(-3.4, 0.4, 0)), DARK),
    part(tube([new Vector3(-3.25, 1.1, 0), new Vector3(-2.62, 1.18, 0.1)], [0.03, 0.024], 5), DARK),
    part(rod(1), DARK),
    part(rod(-1), DARK),
    // Fenders.
    part(place(ellipsoid(0.16, 0.2, 0.16, 5, 8), at(-1.35, 0.5, -1.2)), CORAL, { rough: 0.4 }),
    part(place(ellipsoid(0.16, 0.2, 0.16, 5, 8), at(0.95, 0.52, -1.19)), CORAL, { rough: 0.4 }),
  ];
}

const LANTERN = new Vector3(0.42, 1.98, -0.55);

function lantern(): Piece[] {
  const { x, y, z } = LANTERN;
  const glass = stack(
    [
      [-0.09, 0, 0],
      [-0.09, 0.07, 0.07],
      [0, 0.085, 0.085],
      [0.09, 0.06, 0.06],
      [0.09, 0, 0],
    ],
    7,
  );
  const cap = stack(
    [
      [0.08, 0.1, 0.1],
      [0.15, 0.02, 0.02],
      [0.36, 0.01, 0.01],
    ],
    6,
  );
  return [
    part(place(glass, at(x, y, z)), CREAM, { glow: 1, rough: 0.2 }),
    part(place(cap, at(x, y, z)), DARK),
  ];
}

function build(): BufferGeometry {
  const crew: Piece[] = [
    figure({
      ...{ x: 1.95, y: 0.87, z: -0.2, yaw: 0.95, posture: 'stand', skin: SKIN.brown },
      ...{ bottom: CORAL, energy: 1, longHair: true, top: SUN },
    }),
    figure({
      ...{ x: 0.05, y: FLOOR, z: -0.42, yaw: 1, posture: 'stand', skin: SKIN.deep },
      ...{ bottom: TURQUOISE, energy: 0.8, headgear: 'straw', raise: 'right' },
    }),
    figure({
      ...{ x: -1.05, y: FLOOR, z: -0.3, yaw: 1.15, posture: 'stand', skin: SKIN.tan },
      ...{ top: WHITE, bottom: DARK, energy: 0.9 },
    }),
    figure({
      ...{ x: 0.75, y: 0.7, z: -0.72, yaw: 1.3, posture: 'sit', skin: SKIN.brown, size: 0.82 },
      ...{ top: CORAL, bottom: WHITE, energy: 0.5 },
    }),
    figure({
      ...{ x: -2.25, y: 0.72, z: 0.1, yaw: 0.3, posture: 'sit', skin: SKIN.brown, lean: 0.12 },
      ...{ top: TURQUOISE, bottom: DARK, headgear: CREAM, energy: 0.4, raise: 'left' },
    }),
  ].flat();
  return buildBoat(
    [...hullPieces(), ...awning(), ...bunting(), ...gear(), ...lantern(), ...crew],
    LANTERN,
  );
}

// Small Tahitian fishing boat full of friends: they look to port and ahead, where the player is.
export const POTI: BoatDesign = {
  build,
  lantern: LANTERN,
  length: 7,
  height: 2.6,
  tone: paint(0.2, 0.2, 0.19),
  sway: 0.05,
  crewed: true,
};
