import { type BufferGeometry, Vector3 } from 'three';
import { monotoneCurve } from '@src/core/curve';
import { lerp, smoothstep } from '@src/core/math';
import { figure, SKIN } from '@src/life/boats/figure';
import { at, type BoatDesign, buildBoat, type Hull, part, planking } from '@src/life/boats/kit';
import { paint, type Piece } from '@src/life/sculpt/assemble';
import { box, place, stack, surface, tube } from '@src/life/sculpt/shapes';

const WHITE = paint(0.8, 0.8, 0.78);
const CORAL = paint(0.74, 0.1, 0.035);
const BLACK = paint(0.016, 0.017, 0.02);
const GREY = paint(0.12, 0.13, 0.14);
const SUN = paint(0.88, 0.5, 0.03);
const TURQUOISE = paint(0.015, 0.3, 0.32);

const HULL: Hull = {
  stern: (t) => -1.55 - 0.1 * t,
  bow: (t) => 1.25 + 0.5 * t,
  keel: (u) => -0.22 + 0.24 * smoothstep(0.65, 1, u),
  sheer: (u) => 0.36 + 0.2 * Math.pow(u, 3),
  breadth: (u, t) => {
    const plan = u < 0.55 ? 1 : 1 - Math.pow((u - 0.55) / 0.45, 2.4);
    return 0.56 * plan * Math.pow(t, 0.5) + 0.01;
  },
};

// Height and half width of the bodywork along X.
const LINE = [-1.6, -1.35, -0.9, -0.3, 0.1, 0.45, 0.8, 1.2, 1.6, 1.76];
const ridge = monotoneCurve(LINE, [0.4, 0.72, 0.8, 0.76, 0.72, 0.98, 0.94, 0.78, 0.6, 0.5]);
const shoulder = monotoneCurve(LINE, [0.24, 0.25, 0.24, 0.21, 0.22, 0.3, 0.34, 0.3, 0.17, 0.03]);
const plan = monotoneCurve(LINE, [0.5, 0.56, 0.57, 0.57, 0.57, 0.56, 0.51, 0.39, 0.18, 0.02]);

function bodywork(): Piece[] {
  // From the rail on one side, over the ridge, to the other rail.
  const skin = (from: number, to: number, edge: number, peak: number) =>
    [-1, 1].map((side) =>
      surface(18, 4, (u, v, out) => {
        const x = lerp(LINE[0], LINE[LINE.length - 1], u);
        const k = lerp(from, to, v);
        const rail = 0.37 + 0.18 * smoothstep(0.4, 1.7, x);
        const rise = smoothstep(edge, peak, k);
        out.set(
          x,
          lerp(rail, ridge(x), rise),
          side *
            (k < edge
              ? lerp(plan(x), shoulder(x), k / edge)
              : shoulder(x) * (1 - (k - edge) / (1 - edge)) ** 0.7),
        );
      }),
    );
  return [
    ...skin(0, 0.62, 0.4, 0.8).map((s) => part(s, WHITE, { rough: 0.2 })),
    ...skin(0.62, 1, 0.4, 0.8).map((s) => part(s, CORAL, { rough: 0.2 })),
  ];
}

function details(): Piece[] {
  const { keel, sheer } = HULL;
  const seat = surface(6, 6, (u, v, out) => {
    const x = lerp(-1.4, 0.12, u);
    const angle = (v - 0.5) * Math.PI;
    out.set(x, ridge(x) - 0.09 + 0.16 * Math.cos(angle), 0.21 * Math.sin(angle));
  });
  const mirrorAt = (side: number) =>
    part(place(box(0.05, 0.1, 0.17, 0.02), at(0.7, 1.03, side * 0.31)), BLACK, { rough: 0.2 });
  return [
    ...planking(HULL, keel, (u) => sheer(u) - 0.07, 10, 2).map((s) =>
      part(s, BLACK, { rough: 0.3 }),
    ),
    ...planking(HULL, (u) => sheer(u) - 0.07, sheer, 10, 1).map((s) =>
      part(s, SUN, { rough: 0.35 }),
    ),
    part(place(box(0.05, 0.5, 1.02, 0.01), at(-1.6, 0.13, 0)), BLACK),
    part(seat, BLACK, { rough: 0.55 }),
    part(tube([new Vector3(0.62, 0.95, 0), new Vector3(0.38, 1.16, 0)], [0.06, 0.05], 6), BLACK),
    part(
      tube(
        [new Vector3(0.3, 1.18, -0.4), new Vector3(0.38, 1.18, 0), new Vector3(0.3, 1.18, 0.4)],
        [0.022],
        5,
      ),
      BLACK,
    ),
    mirrorAt(-1),
    mirrorAt(1),
    // Rescue sled.
    part(place(box(1.45, 0.13, 1.1, 0.05), at(-2.45, 0.1, 0)), SUN, { rough: 0.7 }),
    part(place(box(1.2, 0.02, 0.4, 0.005), at(-2.42, 0.175, 0)), TURQUOISE, { rough: 0.8 }),
    part(
      tube(
        [
          new Vector3(-3, 0.18, -0.42),
          new Vector3(-2.7, 0.3, -0.42),
          new Vector3(-2.2, 0.3, -0.42),
          new Vector3(-1.9, 0.18, -0.42),
        ],
        [0.022],
        4,
      ),
      BLACK,
    ),
    part(
      tube(
        [
          new Vector3(-3, 0.18, 0.42),
          new Vector3(-2.7, 0.3, 0.42),
          new Vector3(-2.2, 0.3, 0.42),
          new Vector3(-1.9, 0.18, 0.42),
        ],
        [0.022],
        4,
      ),
      BLACK,
    ),
  ];
}

const LANTERN = new Vector3(-1.52, 1.5, 0);

function build(): BufferGeometry {
  const crew = [
    figure({
      ...{ x: -0.12, y: 0.82, z: 0, yaw: 0, posture: 'straddle', skin: SKIN.brown, lean: 0.12 },
      ...{ top: CORAL, bottom: BLACK, headgear: BLACK, energy: 0 },
      hold: { left: [0.42, -0.26, 0.14], right: [0.42, -0.26, 0.14] },
    }),
    figure({
      ...{ x: -0.86, y: 0.88, z: 0, yaw: 0, posture: 'straddle', skin: SKIN.tan, size: 1.04 },
      ...{ top: TURQUOISE, bottom: GREY, headgear: SUN, energy: 0, camera: true, tracks: true },
      hold: { left: [0.4, 0.17, -0.14], right: [0.21, 0.16, -0.06] },
    }),
  ].flat();
  const lamp = stack(
    [
      [1.42, 0, 0],
      [1.42, 0.055, 0.055],
      [1.56, 0.055, 0.055],
      [1.6, 0, 0],
    ],
    7,
  );
  return buildBoat(
    [
      ...bodywork(),
      ...details(),
      part(tube([new Vector3(-1.52, 0.5, 0), new Vector3(-1.52, 1.42, 0)], [0.018], 4), GREY),
      part(place(lamp, at(-1.52, 0, 0)), WHITE, { glow: 1, rough: 0.2 }),
      ...crew,
    ],
    LANTERN,
  );
}

// Water patrol ski: the pilot holds it in place while the photographer follows the ride.
export const JETSKI: BoatDesign = {
  build,
  lantern: LANTERN,
  length: 3.8,
  height: 2,
  tone: paint(0.12, 0.08, 0.07),
  sway: 0.06,
  crewed: false,
};
