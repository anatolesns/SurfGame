import { type BufferGeometry, Matrix4, Vector3 } from 'three';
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
import { box, ellipsoid, place, type Shape, surface, tube } from '@src/life/sculpt/shapes';

const WHITE = paint(0.62, 0.64, 0.66);
const SHADE = paint(0.46, 0.49, 0.52);
const NAVY = paint(0.012, 0.035, 0.09);
const GLASS = paint(0.012, 0.018, 0.026);
const STEEL = paint(0.42, 0.44, 0.46);
const CORAL = paint(0.72, 0.11, 0.05);

const SPREAD = 2.55;

const HULL: Hull = {
  stern: (t) => -6.1 + 0.9 * (1 - t),
  bow: (t) => 5.95 + 0.4 * t,
  keel: (u) => -0.42 + 0.34 * smoothstep(0.78, 1, u),
  sheer: (u) => 1.2 + 0.22 * u - 0.72 * smoothstep(0.1, 0, u),
  breadth: (u, t) => {
    const plan = u < 0.45 ? lerp(0.8, 1, u / 0.45) : 1 - Math.pow((u - 0.45) / 0.55, 2.5);
    return 0.56 * plan * Math.pow(t, 0.32) + 0.015;
  },
};

function hullPieces(): Piece[] {
  const { sheer, keel } = HULL;
  const gloss = { rough: 0.22 };
  const pieces = [
    ...planking(HULL, keel, () => 0.08, 14, 2).map((s) => part(s, NAVY, gloss)),
    ...planking(
      HULL,
      () => 0.08,
      (u) => sheer(u) - 0.24,
      14,
      2,
    ).map((s) => part(s, WHITE, gloss)),
    ...planking(
      HULL,
      (u) => sheer(u) - 0.24,
      (u) => sheer(u) - 0.17,
      14,
      1,
    ).map((s) => part(s, NAVY, gloss)),
    ...planking(HULL, (u) => sheer(u) - 0.17, sheer, 14, 1).map((s) => part(s, WHITE, gloss)),
    part(across(HULL, 0, 0.995, 14, sheer), WHITE, { rough: 0.5 }),
    part(
      surface(3, 2, (u, v, out) => {
        hullPoint(HULL, 0, lerp(keel(0), sheer(0), u), 1, out);
        out.z *= v * 2 - 1;
      }),
      WHITE,
      gloss,
    ),
  ];
  // Long hull windows.
  for (const side of [-1, 1]) {
    const pane = surface(6, 1, (u, v, out) => {
      const along = lerp(0.3, 0.62, u);
      const slope = 0.13 * Math.min(1, (1 - u) * 5) * Math.min(1, u * 9);
      hullPoint(HULL, along, 0.74 + (v - 0.35) * 2 * slope, side, out);
      out.z += side * 0.012;
    });
    pieces.push(part(pane, GLASS, { rough: 0.08 }));
  }
  return pieces;
}

const CABIN = { from: -2.5, to: 2.7 };

// Rounded coach roof between two heights: `u` follows the outline, seen from above.
function cabinBand(low: number, high: number, inset: number): Shape {
  const outline = (u: number, k: number, out: Vector3) => {
    const angle = u * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const slope = k * inset;
    const x = Math.sign(c) * Math.pow(Math.abs(c), 0.55);
    const z = Math.sign(s) * Math.pow(Math.abs(s), 0.42);
    const middle = (CABIN.from + CABIN.to) / 2 - slope * 0.75;
    const half = (CABIN.to - CABIN.from) / 2 - slope * 1.1;
    out.set(middle + x * half, lerp(low, high, k), z * (1.92 - slope * 0.6));
  };
  return surface(24, 1, (u, v, out) => outline(u, v, out));
}

function superstructure(): Piece[] {
  const roof = surface(8, 4, (u, v, out) => {
    const x = lerp(-5.5, 1.75, u);
    const z = (v * 2 - 1) * (1.95 - 0.35 * smoothstep(0.7, 1, u));
    out.set(x, 2.62 + 0.1 * (1 - (z / 1.95) ** 2) - 0.2 * smoothstep(0.75, 1, u), z);
  });
  const shade: Painter = (_p, n, _u, _v, out) => out.copy(n.y < 0 ? SHADE : WHITE);
  const posts = [-5.3, -3.2].flatMap((x) =>
    [-1.8, 1.8].map((z) =>
      part(tube([new Vector3(x, 1, z), new Vector3(x, 2.66, z)], [0.04], 5), STEEL, {
        rough: 0.25,
      }),
    ),
  );
  const net = surface(4, 6, (u, v, out) => {
    const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
    out.set(lerp(2.7, 5.35, u), 1.12 - 0.1 * sag, (v * 2 - 1) * (SPREAD - 0.4));
  });
  return [
    part(place(box(7.7, 0.34, 4.6, 0.08), at(-1.6, 0.92, 0)), WHITE, { rough: 0.4 }),
    part(place(box(3.4, 0.03, 3.9, 0.01), at(-3.9, 1.11, 0)), paint(0.4, 0.24, 0.12)),
    part(cabinBand(1.08, 1.5, 0.12), WHITE, { rough: 0.3 }),
    part(cabinBand(1.5, 2.16, 0.62), GLASS, { rough: 0.08 }),
    part(place(cabinBand(0, 0.3, 0.3), at(-0.4, 2.16, 0)), WHITE, { rough: 0.3 }),
    part(roof, shade, { rough: 0.4 }),
    part(place(box(7.2, 0.07, 0.05), at(-1.9, 2.6, -1.93)), WHITE),
    part(place(box(7.2, 0.07, 0.05), at(-1.9, 2.6, 1.93)), WHITE),
    ...posts,
    part(net, paint(0.1, 0.11, 0.12), { rough: 0.95 }),
    part(tube([new Vector3(5.4, 1.2, -SPREAD), new Vector3(5.4, 1.2, SPREAD)], [0.09], 6), STEEL, {
      rough: 0.25,
    }),
    // Helm, dinghy on its davits and life raft.
    part(place(box(0.5, 0.95, 0.8, 0.08), at(-2.95, 1.6, 1.35)), WHITE),
    part(place(ellipsoid(0.34, 0.24, 1.35, 5, 8), at(-6.25, 1.3, 0)), SHADE, { rough: 0.7 }),
    part(place(box(0.5, 0.2, 2.1, 0.05), at(-6.2, 1.2, 0)), NAVY),
  ];
}

const MASTHEAD = new Vector3(1.05, 17.4, 0);

function rig(): Piece[] {
  const line = (x: number, y: number, z: number, top = 16.9) =>
    part(tube([new Vector3(MASTHEAD.x, top, 0), new Vector3(x, y, z)], [0.032], 3), STEEL);
  const furled = tube(
    [new Vector3(5.35, 1.7, 0), new Vector3(3.6, 7.3, 0), new Vector3(1.4, 15.6, 0)],
    [0.13, 0.15, 0.05],
    6,
  );
  // Sail resting in its bag along the boom.
  const bag = tube(
    [
      new Vector3(0.8, 3.72, 0),
      new Vector3(0.4, 3.78, 0),
      new Vector3(-2.4, 3.62, 0),
      new Vector3(-4.9, 3.42, 0),
    ],
    [0.1, 0.27, 0.23, 0.12],
    7,
  );
  const spreader = (y: number, reach: number) =>
    part(tube([new Vector3(1.05, y, -reach), new Vector3(1.05, y, reach)], [0.03], 4), WHITE);
  const streamer = surface(5, 1, (u, v, out) => {
    out.set(1.05 - u * 0.95, 17.5 + (v - 0.5) * 0.42, 0);
  });
  return [
    part(tube([new Vector3(1.1, 2.4, 0), MASTHEAD], [0.13, 0.085], 7), WHITE, { rough: 0.25 }),
    part(tube([new Vector3(1, 3.4, 0), new Vector3(-5, 3.15, 0)], [0.09], 6), WHITE, {
      rough: 0.25,
    }),
    part(bag, NAVY, { rough: 0.8 }),
    part(furled, WHITE, { rough: 0.7 }),
    spreader(7.2, 0.95),
    spreader(12.1, 0.7),
    line(-1.6, 1.4, -SPREAD - 0.35),
    line(-1.6, 1.4, SPREAD + 0.35),
    line(5.4, 1.2, 0),
    part(streamer, CORAL, { thin: 0.7, flutter: 0.8 }),
  ];
}

const LANTERN = new Vector3(-3.4, 2.42, -0.9);

function build(): BufferGeometry {
  const hulls = [-SPREAD, SPREAD].flatMap((z) =>
    hullPieces().map((piece) => ({
      ...piece,
      shape: place(piece.shape, new Matrix4().makeTranslation(0, 0, z)),
    })),
  );
  const rails = [-1, 1].flatMap((side) => {
    const line = sheerLine(HULL, side, 9).slice(2);
    for (const point of line) point.set(point.x, point.y + 0.62, side * (SPREAD + 0.32));
    const legs = [1, 3, 5].map((i) =>
      part(tube([line[i], line[i].clone().setY(line[i].y - 0.62)], [0.022], 3), STEEL),
    );
    return [part(tube(line, [0.026], 3), STEEL), ...legs];
  });
  const crew = [
    figure({
      ...{ x: 3.4, y: 1.08, z: -0.9, yaw: 1.2, posture: 'stand', skin: SKIN.tan },
      ...{ bottom: NAVY, energy: 0.9 },
    }),
    figure({
      ...{ x: 4.3, y: 1.08, z: -0.2, yaw: 1.05, posture: 'stand', skin: SKIN.brown },
      ...{ top: CORAL, bottom: WHITE, longHair: true, energy: 0.8 },
    }),
    figure({
      ...{ x: -4.6, y: 1.12, z: -1.35, yaw: 1.35, posture: 'stand', skin: SKIN.tan },
      ...{ top: WHITE, bottom: NAVY, headgear: 'straw', energy: 0.6, raise: 'left' },
    }),
  ].flat();
  const glass = place(ellipsoid(0.1, 0.13, 0.1, 5, 7), at(LANTERN.x, LANTERN.y, LANTERN.z));
  return buildBoat(
    [
      ...hulls,
      ...superstructure(),
      ...rig(),
      ...rails,
      part(glass, WHITE, { glow: 1, rough: 0.2 }),
      ...crew,
    ],
    LANTERN,
  );
}

// Cruising catamaran at anchor, sails stowed, with a few guests on deck.
export const CATAMARAN: BoatDesign = {
  build,
  lantern: LANTERN,
  length: 12,
  height: 3.4,
  tone: paint(0.3, 0.32, 0.35),
  sway: 0.014,
  crewed: true,
};
