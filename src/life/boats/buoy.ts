import { type BufferGeometry, Vector3 } from 'three';
import { smoothstep } from '@src/core/math';
import { at, type BoatDesign, buildBoat, part } from '@src/life/boats/kit';
import { paint, type Painter, type Piece } from '@src/life/sculpt/assemble';
import { ellipsoid, type Level, place, spindle, stack, tube } from '@src/life/sculpt/shapes';

const RED = paint(0.62, 0.035, 0.02);
const WHITE = paint(0.8, 0.79, 0.75);
const RUST = paint(0.2, 0.07, 0.03);
const WEED = paint(0.05, 0.07, 0.025);
const BLACK = paint(0.015, 0.015, 0.02);

// Sun-bleached and rusty near the water.
const weathered: Painter = (p, _n, _u, _v, out) => {
  const streak = 0.5 + 0.5 * Math.sin(Math.atan2(p.z, p.x) * 7 + p.y * 3);
  out.copy(RED).lerp(RUST, 0.45 * streak * smoothstep(1.6, 0.4, p.y));
  out.lerp(WEED, smoothstep(0.26, 0.08, p.y) * 0.85);
};

// Crested tern resting on the drum.
function tern(x: number, z: number, yaw: number): Piece[] {
  const base = at(x, 0.56, z, yaw);
  const body = spindle(
    [
      [-0.34, 0.12, 0.004, 0.006],
      [-0.2, 0.14, 0.03, 0.03],
      [-0.04, 0.17, 0.062, 0.055],
      [0.08, 0.2, 0.058, 0.05],
      [0.13, 0.26, 0.05, 0.04],
      [0.18, 0.31, 0.034, 0.03],
      [0.21, 0.31, 0.006, 0.006],
    ],
    7,
  );
  const bill = spindle(
    [
      [0.2, 0.31, 0.016, 0.012],
      [0.31, 0.3, 0.001, 0.001],
    ],
    4,
  );
  const cap = place(ellipsoid(0.05, 0.02, 0.031, 3, 6), at(0.155, 0.332, 0));
  const leg = tube([new Vector3(0, 0, 0), new Vector3(0, 0.12, 0)], [0.01], 3);
  return [
    part(place(body, base), WHITE),
    part(place(bill, base), paint(0.8, 0.36, 0.02)),
    part(place(cap, base), BLACK),
    part(place(leg, base), BLACK),
  ];
}

const LANTERN = new Vector3(0, 3.62, 0);

function build(): BufferGeometry {
  const ring = (levels: Level[], color: typeof RED | Painter, sides = 14, rough = 0.5) =>
    part(stack(levels, sides), color, { rough });
  const drum: Level[] = [
    [-0.6, 0, 0],
    [-0.6, 0.7, 0.7],
    [-0.1, 0.95, 0.95],
    [0.1, 0.98, 0.98],
    [0.42, 0.96, 0.96],
    [0.55, 0.84, 0.84],
    [0.56, 0.4, 0.4],
  ];
  const cone = (low: number, high: number): Level[] => {
    const radius = (y: number) => 0.44 - (y - 0.55) * 0.13;
    return [low, high].map((y): Level => [y, radius(y), radius(y)]);
  };
  const legs = [0, 1, 2, 3].map((i) => {
    const angle = (i + 0.5) * (Math.PI / 2);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return part(
      tube(
        [new Vector3(c * 0.22, 2.2, s * 0.22), new Vector3(c * 0.12, 2.92, s * 0.12)],
        [0.022],
        4,
      ),
      paint(0.2, 0.2, 0.2),
    );
  });
  return buildBoat(
    [
      ring(drum, weathered, 18),
      ring(
        [
          [0.2, 0.97, 0.97],
          [0.24, 1.04, 1.04],
          [0.34, 1.04, 1.04],
          [0.38, 0.97, 0.97],
        ],
        BLACK,
        18,
        0.9,
      ),
      ring(cone(0.55, 1.25), weathered),
      ring(cone(1.25, 1.62), WHITE),
      ring(cone(1.62, 2.2), RED),
      ring(
        [
          [2.2, 0.225, 0.225],
          [2.2, 0, 0],
        ],
        RED,
      ),
      ...legs,
      ring(
        [
          [2.88, 0, 0],
          [2.88, 0.27, 0.27],
          [2.88, 0.27, 0.27],
          [3.42, 0.27, 0.27],
          [3.42, 0.27, 0.27],
          [3.42, 0, 0],
        ],
        RED,
        12,
      ),
      part(
        stack(
          [
            [3.42, 0.075, 0.075],
            [3.56, 0.085, 0.085],
            [3.66, 0.05, 0.05],
            [3.68, 0, 0],
          ],
          7,
        ),
        paint(0.75, 0.1, 0.06),
        { glow: 1, rough: 0.2 },
      ),
      ...tern(0.62, -0.3, 2.4),
      ...tern(-0.1, -0.66, 1.1),
    ],
    LANTERN,
  );
}

// Port-hand channel mark: red, with a can on top and a light.
export const BUOY: BoatDesign = {
  build,
  lantern: LANTERN,
  length: 2.1,
  height: 3.4,
  tone: paint(0.2, 0.02, 0.015),
  sway: 0.085,
  crewed: false,
};
