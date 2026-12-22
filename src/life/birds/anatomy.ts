import { type BufferGeometry, type Color, CubicBezierCurve3, Matrix4, Vector3 } from 'three';
import { monotoneCurve } from '@src/core/curve';
import { smoothstep } from '@src/core/math';
import { assemble, paint, type Painter, type Piece } from '@src/life/sculpt/assemble';
import {
  blade,
  ellipsoid,
  place,
  type Section,
  type Shape,
  spindle,
} from '@src/life/sculpt/shapes';

// Birds face +X with their wings flat along Z, in meters. The `wing` attribute holds the distance
// from the shoulder and the side: the plumage material bends the wings from there.
interface WingPlan {
  shoulder: number;
  // Distance from the shoulder, then position of both edges along X.
  spans: readonly number[];
  lead: readonly number[];
  trail: readonly number[];
  thickness: number;
  segments: number;
}

const mirror = new Matrix4().makeScale(1, 1, -1);

function wingShape({ shoulder, spans, lead, trail, thickness, segments }: WingPlan): Shape {
  const front = monotoneCurve(spans, lead);
  const back = monotoneCurve(spans, trail);
  const reach = spans[spans.length - 1];
  // Denser toward the tip, where the outline curves.
  const at = (u: number) => reach * (1 - Math.pow(1 - u, 1.35));
  return blade({
    lead: (u, out) => out.set(front(at(u)), 0, shoulder + at(u)),
    trail: (u, out) => out.set(back(at(u)), 0, shoulder + at(u)),
    thickness: (u) => thickness * (1 - 0.8 * u),
    spans: segments,
    chords: 2,
  });
}

function wings(plan: WingPlan, color: Painter | Color): Piece[] {
  return [new Matrix4(), mirror].map((matrix, i) => ({
    shape: place(wingShape(plan), matrix),
    color,
    constants: { wing: [plan.shoulder, i === 0 ? 1 : -1] },
  }));
}

function tailFeathers(
  lead: [number, number][],
  trail: [number, number][],
  color: Painter | Color,
  spans: number,
): Piece[] {
  const edge = (points: [number, number][]) => {
    const [a, b, c, d] = points.map(([x, z]) => new Vector3(x, 0, z));
    return new CubicBezierCurve3(a, b, c, d);
  };
  const outer = edge(lead);
  const inner = edge(trail);
  return [new Matrix4(), mirror].map((matrix) => ({
    shape: place(
      blade({
        lead: (u, out) => outer.getPoint(u, out),
        trail: (u, out) => inner.getPoint(u, out),
        thickness: () => 0.004,
        spans,
        chords: 1,
      }),
      matrix,
    ),
    color,
  }));
}

const DEFAULTS = { wing: [0, 0] };

const FRIGATE_WING: WingPlan = {
  shoulder: 0.045,
  spans: [0, 0.14, 0.27, 0.38, 0.48, 0.62, 0.8, 0.98, 1.1],
  lead: [0.095, 0.122, 0.17, 0.208, 0.196, 0.142, 0.045, -0.074, -0.166],
  trail: [-0.118, -0.115, -0.08, -0.034, -0.012, -0.024, -0.07, -0.13, -0.172],
  thickness: 0.026,
  segments: 13,
};

const FRIGATE_BODY: Section[] = [
  [-0.36, 0.004, 0.002, 0.002],
  [-0.3, 0.004, 0.018, 0.022],
  [-0.2, 0.002, 0.038, 0.041],
  [-0.08, 0, 0.054, 0.056],
  [0.04, -0.004, 0.062, 0.062],
  [0.14, -0.004, 0.056, 0.056],
  [0.21, 0.004, 0.043, 0.043],
  [0.265, 0.014, 0.036, 0.034],
  [0.31, 0.02, 0.037, 0.034],
  [0.35, 0.019, 0.029, 0.026],
  [0.38, 0.013, 0.015, 0.014],
];

const FRIGATE_BILL: Section[] = [
  [0.36, 0.013, 0.017, 0.014],
  [0.4, 0.008, 0.011, 0.0095],
  [0.46, 0.006, 0.0075, 0.007],
  [0.495, 0.003, 0.0075, 0.006],
  [0.508, -0.008, 0.008, 0.004],
  [0.506, -0.018, 0.001, 0.001],
];

// Great frigatebird: huge angular wings, scissor tail, hooked bill, white breast.
export function frigatebirdGeometry(): BufferGeometry {
  const plume = paint(0.011, 0.0105, 0.012);
  const bar = paint(0.07, 0.052, 0.038);
  const breast = paint(0.72, 0.7, 0.67);
  const body: Painter = (p, _n, _u, _v, out) => {
    const low = 1 - smoothstep(-0.028, 0.004, p.y - 0.01);
    out.copy(plume).lerp(breast, low * smoothstep(0.02, 0.07, p.x) * smoothstep(0.31, 0.26, p.x));
  };
  // Pale bar across the coverts.
  const wing: Painter = (p, _n, _u, _v, out) => {
    const span = Math.abs(p.z);
    const middle = 0.06 + 0.14 * span;
    const inBar = smoothstep(0.045, 0.01, Math.abs(p.x - middle + 0.03));
    out.copy(plume).lerp(bar, inBar * smoothstep(0.03, 0.1, span) * smoothstep(0.42, 0.3, span));
  };
  return assemble(
    [
      { shape: spindle(FRIGATE_BODY, 10), color: body },
      { shape: spindle(FRIGATE_BILL, 6), color: paint(0.2, 0.19, 0.2) },
      {
        shape: place(
          ellipsoid(0.045, 0.022, 0.024, 4, 8),
          new Matrix4().makeTranslation(0.285, -0.022, 0),
        ),
        color: paint(0.55, 0.03, 0.02),
      },
      ...wings(FRIGATE_WING, wing),
      ...tailFeathers(
        [
          [-0.2, 0.036],
          [-0.4, 0.05],
          [-0.6, 0.085],
          [-0.84, 0.15],
        ],
        [
          [-0.34, 0],
          [-0.46, 0.012],
          [-0.62, 0.055],
          [-0.845, 0.148],
        ],
        plume,
        5,
      ),
    ],
    DEFAULTS,
  );
}

const TERN_WING: WingPlan = {
  shoulder: 0.022,
  spans: [0, 0.06, 0.12, 0.17, 0.22, 0.28, 0.34, 0.385],
  lead: [0.046, 0.056, 0.07, 0.074, 0.064, 0.036, -0.008, -0.052],
  trail: [-0.062, -0.064, -0.052, -0.04, -0.035, -0.036, -0.045, -0.058],
  thickness: 0.011,
  segments: 6,
};

const TERN_BODY: Section[] = [
  [-0.14, 0.004, 0.001, 0.001],
  [-0.115, 0.004, 0.009, 0.012],
  [-0.07, 0.001, 0.021, 0.022],
  [-0.01, -0.003, 0.031, 0.03],
  [0.045, -0.003, 0.031, 0.029],
  [0.085, 0.004, 0.025, 0.023],
  [0.11, 0.01, 0.024, 0.022],
  [0.135, 0.011, 0.021, 0.019],
  [0.155, 0.007, 0.011, 0.01],
  [0.163, 0.005, 0.005, 0.005],
];

// White tern: pure white, big dark eye, slim dark bill.
export function ternGeometry(): BufferGeometry {
  const white = paint(0.9, 0.91, 0.93);
  const quill = paint(0.42, 0.44, 0.5);
  const dark = paint(0.012, 0.012, 0.03);
  const wing: Painter = (p, _n, _u, _v, out) => {
    const span = Math.abs(p.z);
    out.copy(white).lerp(quill, 0.65 * smoothstep(0.24, 0.4, span));
  };
  const eye = (side: number): Piece => ({
    shape: place(
      ellipsoid(0.0075, 0.0075, 0.004, 3, 4),
      new Matrix4().makeTranslation(0.132, 0.014, side * 0.0175),
    ),
    color: dark,
  });
  return assemble(
    [
      { shape: spindle(TERN_BODY, 6), color: white },
      {
        shape: spindle(
          [
            [0.152, 0.007, 0.0085, 0.0065],
            [0.175, 0.005, 0.005, 0.004],
            [0.206, 0.002, 0.0005, 0.0005],
          ],
          4,
        ),
        color: dark,
      },
      eye(1),
      eye(-1),
      ...wings(TERN_WING, wing),
      ...tailFeathers(
        [
          [-0.08, 0.018],
          [-0.13, 0.024],
          [-0.17, 0.036],
          [-0.225, 0.05],
        ],
        [
          [-0.12, 0],
          [-0.155, 0.004],
          [-0.185, 0.02],
          [-0.226, 0.049],
        ],
        white,
        3,
      ),
    ],
    DEFAULTS,
  );
}
